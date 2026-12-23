package com.perpetux.sintonia.player;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Collegando l'auto si rileggono i feed di TUTTI i podcast (non solo quelli con il campanello, che controlla ControlloWorker),
 * anche se l'app è chiusa: le puntate uscite dopo l'ultima che l'app conosce si aggiungono ad avvisi-nuove.json e gli elenchi
 * in auto si aggiornano da soli. Nessuna notifica. Richieste condizionali (304 = feed non cambiato) con una memoria propria:
 * quella del ControlloWorker serve alle notifiche.
 */
final class AutoFeed {
    private AutoFeed() { }

    static final String CACHE = "sintonia-feed-auto";
    private static final long OGNI = 10 * 60000L, VECCHIE = 14 * 86400000L;
    private static final int PER_PODCAST = 5, INSIEME = 6;
    private static boolean inCorso;
    private static long ultimo;
    private static int riprove;

    /** Da chiamare quando l'auto si collega o sfoglia: al massimo un giro ogni 10 minuti; senza rete si riprova da solo. */
    static synchronized void aggiorna(Context contesto, boolean subito) {
        if (inCorso || !subito && System.currentTimeMillis() - ultimo < OGNI) return;
        final Context c = contesto.getApplicationContext();
        inCorso = true;
        new Thread(() -> giro(c), "auto-feed").start();
    }

    private static void giro(Context c) {
        final AtomicInteger riusciti = new AtomicInteger(), falliti = new AtomicInteger();
        try {
            JSONArray pod;
            final java.util.Set<String> noti = new java.util.HashSet<>();
            final List<JSONObject> lista = new ArrayList<>();
            synchronized (AutoLibreria.class) { // copia di quello che serve: i dati possono cambiare durante il giro
                JSONObject d = AutoLibreria.dati(c), n = d.optJSONObject("noti");
                pod = d.optJSONArray("podcast");
                for (int i = 0; pod != null && i < pod.length(); i++) {
                    JSONObject p = pod.optJSONObject(i);
                    if (p != null && p.optString("u").startsWith("http"))
                        lista.add(new JSONObject().put("id", p.optString("id")).put("t", p.optString("t")).put("u", p.optString("u")).put("ult", p.optLong("ult")));
                }
                if (n != null) for (java.util.Iterator<String> k = n.keys(); k.hasNext(); ) noti.add(k.next());
            }
            final SharedPreferences cache = c.getSharedPreferences(CACHE, 0);
            ExecutorService es = Executors.newFixedThreadPool(INSIEME);
            for (JSONObject p : lista) es.execute(() -> {
                String u = p.optString("u");
                try {
                    List<ControlloWorker.Uscita> l = ControlloWorker.leggiFeed(u, cache, true);
                    riusciti.incrementAndGet();
                    if (l == null) return; // non cambiato
                    long ora = System.currentTimeMillis(), dopo = Math.max(p.optLong("ult"), ora - VECCHIE);
                    List<JSONObject> nuove = new ArrayList<>();
                    for (ControlloWorker.Uscita x : l) {
                        if (nuove.size() >= PER_PODCAST) break;
                        if (x.data <= dopo || x.data > ora + 86400000L || noti.contains(AutoLibreria.idPuntata(p.optString("id"), x.guid))) continue;
                        nuove.add(AutoLibreria.avvisata(p.optString("id"), p.optString("t"), x));
                    }
                    if (!nuove.isEmpty()) AutoLibreria.aggiungiAvvisate(c, nuove);
                } catch (Exception e) { // la prossima volta si rilegge intero
                    falliti.incrementAndGet();
                    cache.edit().remove("e|" + u).remove("m|" + u).apply();
                }
            });
            es.shutdown();
            es.awaitTermination(5, java.util.concurrent.TimeUnit.MINUTES);
        } catch (Exception ignorata) { }
        CopertineAuto.pulisci(c);
        boolean senzaRete = riusciti.get() == 0 && falliti.get() > 0;
        PlaybackService.reg("feed per l'auto: letti " + riusciti.get() + ", non riusciti " + falliti.get());
        synchronized (AutoFeed.class) {
            inCorso = false;
            if (!senzaRete) { ultimo = System.currentTimeMillis(); riprove = 0; }
            else if (riprove++ < 5) new Handler(Looper.getMainLooper()).postDelayed(() -> { if (PlaybackService.session != null) aggiorna(c, true); }, 30000);
            else riprove = 0;
        }
    }
}
