package com.perpetux.sintonia.player;

import android.content.Context;
import android.os.Build;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;

import org.drinkless.tdlib.JsonClient;
import org.json.JSONObject;

import java.io.File;
import java.security.SecureRandom;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Telegram con l'account dell'utente, tramite TDLib (libreria ufficiale di Telegram, interfaccia JSON).
 * Solo nella versione GitHub: nelle build senza TDLib o senza chiave {@link #disponibile()} è falso e tutto resta spento.
 * Un solo client per l'app; un filo legge risposte e aggiornamenti. L'app (JS) manda richieste TDLib qualsiasi con
 * {@link #chiedi}; le risposte tornano alla PluginCall giusta grazie a "@extra". Gli aggiornamenti utili diventano eventi.
 * Dati di TDLib (sessione compresa) in files/tg, cifrati con una chiave casuale salvata nelle preferenze private dell'app.
 */
final class Tg {
    interface Ascolto { void evento(String tipo, JSObject dati); }

    /** api_id (0) e api_hash (1), dalla libreria sintoniak (chiave.c scritto durante la build). */
    static native String k(int q);

    private static Tg uno;
    static synchronized Tg di(Context c) { if (uno == null) uno = new Tg(c.getApplicationContext()); return uno; }

    private static Boolean ok;
    static String perche = "";

    /** TDLib e chiave presenti in questa build. */
    static synchronized boolean disponibile() {
        if (ok != null) return ok;
        try { System.loadLibrary("sintoniak"); String id = k(0); if (id == null || id.isEmpty()) { perche = "chiave"; return ok = false; } }
        catch (Throwable t) { perche = "chiave"; return ok = false; }
        try { JsonClient.execute("{\"@type\":\"setLogVerbosityLevel\",\"new_verbosity_level\":1}"); }
        catch (Throwable t) { perche = "tdlib"; return ok = false; }
        return ok = true;
    }

    private final Context ctx;
    private volatile int client = 0;
    private Thread lettore;
    private final Map<String, PluginCall> attese = new ConcurrentHashMap<>();
    private final AtomicLong conta = new AtomicLong();
    volatile Ascolto ascolto;
    private volatile JSONObject stato;      // ultimo authorizationState
    private volatile String rete = "";      // ultimo connectionState

    private Tg(Context c) { ctx = c; }

    /** Avvia il client (se non c'è): TDLib chiede i parametri e poi riprende la sessione salvata, se esiste. */
    synchronized void avvia() {
        if (client != 0 || !disponibile()) return;
        client = JsonClient.createClientId();
        if (lettore == null) { lettore = new Thread(this::leggi, "sintonia-tdlib"); lettore.setDaemon(true); lettore.start(); }
        JsonClient.send(client, "{\"@type\":\"getOption\",\"name\":\"version\"}");
    }

    boolean avviato() { return client != 0; }

    JSObject statoJs() {
        JSObject r = new JSObject();
        r.put("disponibile", disponibile());
        r.put("perche", perche);
        r.put("avviato", client != 0);
        r.put("rete", rete);
        try { if (stato != null) r.put("stato", stato); } catch (Exception ignorata) { }
        return r;
    }

    /** Richiesta TDLib qualsiasi ({"@type": ...}); la risposta (anche {"@type":"error"}) risolve la chiamata. */
    void chiedi(PluginCall call, JSONObject q) {
        if (!disponibile()) { call.reject("non disponibile"); return; }
        avvia();
        String extra = "s" + conta.incrementAndGet();
        try { q.put("@extra", extra); } catch (Exception e) { call.reject("richiesta"); return; }
        attese.put(extra, call);
        JsonClient.send(client, q.toString());
    }

    // ---------- richieste dalla parte nativa (streaming, auto): attesa della risposta ----------
    private static final class Attesa { final java.util.concurrent.CountDownLatch fatto = new java.util.concurrent.CountDownLatch(1); volatile JSONObject r; }
    private final Map<String, Attesa> sinc = new ConcurrentHashMap<>();
    private final Object segnale = new Object();

    /** Richiesta TDLib con risposta attesa (non dal filo principale). Errore TDLib = IOException. */
    JSONObject chiediSync(JSONObject q, long ms) throws java.io.IOException {
        if (!disponibile()) throw new java.io.IOException("Telegram non disponibile");
        avvia();
        String extra = "j" + conta.incrementAndGet();
        Attesa a = new Attesa();
        try { q.put("@extra", extra); } catch (Exception e) { throw new java.io.IOException(e); }
        sinc.put(extra, a);
        JsonClient.send(client, q.toString());
        try { if (!a.fatto.await(ms, java.util.concurrent.TimeUnit.MILLISECONDS)) { sinc.remove(extra); throw new java.io.IOException("Telegram: nessuna risposta"); } }
        catch (InterruptedException e) { sinc.remove(extra); Thread.currentThread().interrupt(); throw new java.io.InterruptedIOException(); }
        if ("error".equals(a.r.optString("@type"))) throw new java.io.IOException("Telegram: " + a.r.optString("message"));
        return a.r;
    }

    /** Aspetta che l'accesso sia pronto (sessione ripresa all'avvio del processo, per esempio in auto). */
    void aspettaPronto(long ms) throws java.io.IOException {
        avvia();
        long fine = System.currentTimeMillis() + ms;
        while (true) {
            JSONObject s = stato;
            String t = s != null ? s.optString("@type") : "";
            if ("authorizationStateReady".equals(t)) return;
            if (t.startsWith("authorizationStateWait") && !"authorizationStateWaitTdlibParameters".equals(t)) throw new java.io.IOException("Telegram: accesso non fatto");
            if (System.currentTimeMillis() > fine) throw new java.io.IOException("Telegram: avvio lento");
            synchronized (segnale) { try { segnale.wait(200); } catch (InterruptedException e) { Thread.currentThread().interrupt(); throw new java.io.InterruptedIOException(); } }
        }
    }

    /** Aspetta un aggiornamento di un file (o il tempo indicato). */
    void aspettaFile(long ms) throws java.io.InterruptedIOException {
        synchronized (segnale) { try { segnale.wait(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); throw new java.io.InterruptedIOException(); } }
    }

    private void leggi() {
        while (true) {
            String r;
            try { r = JsonClient.receive(30.0); } catch (Throwable t) { return; }
            if (r == null) continue;
            // dopo l'accesso TDLib manda migliaia di aggiornamenti (chat, messaggi, utenti): si leggono solo quelli utili
            if (!r.contains("\"@extra\"") && !r.startsWith("{\"@type\":\"updateAuthorizationState\"")
                    && !r.startsWith("{\"@type\":\"updateConnectionState\"") && !r.startsWith("{\"@type\":\"updateFile\"")) continue;
            try { gestisci(new JSONObject(r)); } catch (Exception ignorata) { }
        }
    }

    private void gestisci(JSONObject o) throws Exception {
        String t = o.optString("@type");
        String extra = o.optString("@extra", "");
        if (!extra.isEmpty()) {
            Attesa a = sinc.remove(extra);
            if (a != null) { a.r = o; a.fatto.countDown(); return; }
            PluginCall c = attese.remove(extra);
            if (c != null) { o.remove("@extra"); o.remove("@client_id"); JSObject r = new JSObject(); r.put("r", o); c.resolve(r); }
            return;
        }
        if (o.optInt("@client_id", client) != client) return; // client chiuso
        switch (t) {
            case "updateAuthorizationState": {
                JSONObject a = o.getJSONObject("authorization_state");
                String s = a.optString("@type");
                if ("authorizationStateWaitTdlibParameters".equals(s)) { parametri(); return; }
                stato = a;
                synchronized (segnale) { segnale.notifyAll(); }
                if ("authorizationStateClosed".equals(s)) { synchronized (this) { client = 0; } }
                emetti("tgStato", statoJs());
                return;
            }
            case "updateConnectionState": {
                rete = o.getJSONObject("state").optString("@type");
                emetti("tgStato", statoJs());
                return;
            }
            case "updateFile": {
                synchronized (segnale) { segnale.notifyAll(); }
                // all'app solo la fine (o l'arresto) di un download: l'avanzamento continuo dello streaming la rallenterebbe
                JSONObject f = o.getJSONObject("file"), loc = f.optJSONObject("local");
                if (loc == null || !loc.optBoolean("is_downloading_completed") && loc.optBoolean("is_downloading_active")) return;
                JSObject d = new JSObject(); d.put("file", f);
                emetti("tgFile", d);
                return;
            }
            default:
        }
    }

    private void parametri() throws Exception {
        JSONObject p = new JSONObject();
        p.put("@type", "setTdlibParameters");
        p.put("use_test_dc", false);
        p.put("database_directory", new File(ctx.getFilesDir(), "tg").getAbsolutePath());
        p.put("files_directory", new File(ctx.getFilesDir(), "tg-file").getAbsolutePath());
        p.put("database_encryption_key", chiaveDb());
        p.put("use_file_database", true);
        p.put("use_chat_info_database", true);
        p.put("use_message_database", true);
        p.put("use_secret_chats", false);
        p.put("api_id", Integer.parseInt(k(0).trim()));
        p.put("api_hash", k(1));
        p.put("system_language_code", Locale.getDefault().getLanguage());
        p.put("device_model", (Build.MANUFACTURER + " " + Build.MODEL).trim());
        p.put("system_version", "Android " + Build.VERSION.RELEASE);
        String v = "1";
        try { v = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0).versionName; } catch (Exception ignorata) { }
        p.put("application_version", "Sintonia " + v);
        JsonClient.send(client, p.toString());
    }

    /** Chiave casuale del database di TDLib (base64), creata la prima volta. */
    private String chiaveDb() {
        android.content.SharedPreferences sp = ctx.getSharedPreferences("sintonia-tg", 0);
        String k = sp.getString("db", "");
        if (k.isEmpty()) {
            byte[] b = new byte[32]; new SecureRandom().nextBytes(b);
            k = Base64.encodeToString(b, Base64.NO_WRAP);
            sp.edit().putString("db", k).apply();
        }
        return k;
    }

    private void emetti(String tipo, JSObject d) { Ascolto a = ascolto; if (a != null) a.evento(tipo, d); }
}
