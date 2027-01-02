package com.perpetux.sintonia.player;

import android.content.Context;
import android.net.Uri;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.annotation.OptIn;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DataSource;
import androidx.media3.datasource.DataSpec;
import androidx.media3.datasource.HttpDataSource;
import androidx.media3.datasource.TransferListener;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InterruptedIOException;
import java.io.RandomAccessFile;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Copia della puntata in streaming, tenuta finché la si ascolta (cache/ascolto/<id>.audio).
 * Molti podcast inseriscono una pubblicità diversa a ogni richiesta: riaprendo lo stream dopo una pausa lunga lo stesso
 * minuto può cadere su un altro punto del parlato. Qui il file si chiede una volta sola, dall'inizio, e il lettore legge
 * dalla copia mentre si scarica; alla ripresa si continua da quella. Si cancella a puntata finita, o dopo SCADENZA.
 */
@OptIn(markerClass = UnstableApi.class)
final class Ascolto {
    private static final String PREFISSO = "ascolto:";
    private static final long SCADENZA = 3 * 86_400_000L; // dall'ultimo ascolto
    private static final long LONTANO = 300_000;    // un salto più avanti di così non aspetta la copia: si legge dalla rete
    private static final long ANTICIPO = 2_000_000; // prima del play si scarica solo l'inizio
    private static final long SPAZIO = 300_000_000; // da lasciare libero sul telefono
    private static final Map<String, Ascolto> TUTTI = new HashMap<>();
    /** Il lettore vuole suonare (lo scrive PlaybackService). */
    static volatile boolean vuole;

    private final String id, url;
    private final File audio, note;
    private final DataSource.Factory rete;
    private String finale = "";
    private long totale = -1, scaricati, letto;
    private long lunghezza; // dell'ultima apertura: la usa solo il filo che scarica
    private boolean attivo, avviata, tolto;
    private boolean impossibile; // lunghezza ignota o poco spazio: si resta allo streaming di prima
    private boolean cambiato;    // il server ora dà un file diverso: la copia non si può completare
    private IOException errore;

    private Ascolto(Context c, String id, String url, DataSource.Factory rete) {
        this.id = id; this.url = url; this.rete = rete;
        audio = new File(cartella(c), id + ".audio"); note = new File(cartella(c), id + ".json");
        try {
            JSONObject o = new JSONObject(ControlloWorker.leggiFile(note));
            long t = o.getLong("totale");
            if (stesso(o.getString("url"), url) && t > 0 && audio.length() <= t) {
                finale = o.optString("finale"); totale = t; scaricati = audio.length();
            }
        } catch (Exception ignorata) { /* nessuna copia */ }
        if (totale < 0) { audio.delete(); note.delete(); }
    }

    /** Stesso indirizzo senza quello che segue "?", che in alcuni feed cambia a ogni lettura. */
    private static boolean stesso(String a, String b) { return a.replaceAll("[?#].*$", "").equals(b.replaceAll("[?#].*$", "")); }
    private static File cartella(Context c) { File d = new File(c.getCacheDir(), "ascolto"); d.mkdirs(); return d; }
    private static boolean valido(String id) { return id != null && id.matches("e\\w+"); }

    /** Solo le puntate che arrivano dalla rete; libri, radio, musica e file sul telefono restano come sono. */
    static MediaItem segnato(MediaItem m) {
        if (!valido(m.mediaId) || m.localConfiguration == null) return m;
        String sc = m.localConfiguration.uri.getScheme();
        return "http".equals(sc) || "https".equals(sc) ? m.buildUpon().setCustomCacheKey(PREFISSO + m.mediaId).build() : m;
    }

    private static Ascolto di(Context c, String id, String url, DataSource.Factory rete) {
        synchronized (TUTTI) {
            Ascolto a = TUTTI.get(id);
            if (a != null && stesso(a.url, url) && (a.scaricati == 0 || a.audio.exists())) return a;
            // una puntata alla volta: quella lasciata si ferma dov'è, la sua copia resta
            for (Ascolto x : TUTTI.values()) x.ferma();
            TUTTI.clear();
            a = new Ascolto(c, id, url, rete);
            TUTTI.put(id, a);
            return a;
        }
    }

    static boolean completa(Context c, MediaItem m) {
        if (m == null || !valido(m.mediaId) || m.localConfiguration == null) return false;
        File a = new File(cartella(c), m.mediaId + ".audio");
        if (!a.exists()) return false;
        try {
            JSONObject o = new JSONObject(ControlloWorker.leggiFile(new File(cartella(c), m.mediaId + ".json")));
            return a.length() == o.getLong("totale") && stesso(o.getString("url"), m.localConfiguration.uri.toString());
        } catch (Exception e) { return false; }
    }

    /** Puntata finita, segnata come ascoltata o archiviata: la copia non serve più. */
    static void via(Context c, String id) {
        if (!valido(id)) return;
        synchronized (TUTTI) {
            Ascolto a = TUTTI.remove(id);
            if (a != null) a.ferma();
            new File(cartella(c), id + ".audio").delete();
            new File(cartella(c), id + ".json").delete();
        }
    }

    /** Copie iniziate e non più ascoltate (la data del .json è quella dell'ultimo ascolto). */
    static void pulisci(Context c) {
        File[] l = cartella(c).listFiles();
        if (l == null) return;
        synchronized (TUTTI) {
            for (File f : l) {
                String id = f.getName().replaceAll("\\..*$", "");
                if (vuole && TUTTI.containsKey(id)) continue;
                File n = new File(cartella(c), id + ".json");
                if (System.currentTimeMillis() - (n.exists() ? n : f).lastModified() > SCADENZA) via(c, id);
            }
        }
    }

    /** In ascolto o appena messa in pausa: la scadenza riparte da adesso. */
    static void usata(Context c, String id) {
        if (!valido(id)) return;
        File n = new File(cartella(c), id + ".json");
        if (n.exists()) n.setLastModified(System.currentTimeMillis());
    }

    // ---------- scaricamento: una richiesta sola, dall'inizio alla fine ----------

    private synchronized void ferma() { tolto = true; notifyAll(); }

    private synchronized void assicura() {
        if (attivo || impossibile || cambiato || tolto || totale > 0 && scaricati >= totale) return;
        attivo = true; errore = null;
        new Thread(this::scarica, "ascolto-" + id).start();
    }

    /** Dal punto "da"; prima l'indirizzo finale (dopo i rimandi), che di solito ridà proprio lo stesso file. */
    private DataSource apri(long da) throws IOException {
        IOException perche = null; boolean altro = false;
        for (String u : finale.isEmpty() || finale.equals(url) ? new String[] { url } : new String[] { finale, url }) {
            DataSource d = rete.createDataSource();
            try {
                long n = d.open(new DataSpec.Builder().setUri(u).setPosition(da).build());
                if (da == 0 && totale < 0 || n != C.LENGTH_UNSET && da + n == totale) { lunghezza = n; return d; }
                altro = true;
            } catch (IOException e) { perche = e; }
            try { d.close(); } catch (IOException ignorata) { }
        }
        if (altro) { synchronized (this) { cambiato = true; } throw new IOException("file cambiato sul server"); }
        throw perche;
    }

    private void scarica() {
        DataSource d = null;
        try {
            long da; synchronized (this) { da = scaricati; }
            d = apri(da);
            synchronized (this) {
                if (tolto) return;
                if (totale < 0) {
                    if (lunghezza <= 0 || audio.getParentFile().getUsableSpace() < lunghezza + SPAZIO) { impossibile = true; return; }
                    Uri f = d.getUri();
                    finale = f != null ? f.toString() : url;
                    try { ControlloWorker.scriviFile(note, new JSONObject().put("url", url).put("finale", finale).put("totale", lunghezza).toString()); }
                    catch (Exception e) { impossibile = true; return; }
                    totale = lunghezza;
                    notifyAll();
                }
            }
            byte[] b = new byte[64 * 1024];
            try (FileOutputStream o = new FileOutputStream(audio, true)) {
                while (true) {
                    synchronized (this) {
                        long fermoDa = System.currentTimeMillis();
                        while (!avviata && !vuole && !tolto && scaricati > letto + ANTICIPO) {
                            if (System.currentTimeMillis() - fermoDa > 15_000) return; // mai avviata: si riprende quando serve
                            wait(500);
                        }
                        if (vuole) avviata = true;
                        if (tolto || scaricati >= totale) return;
                    }
                    int n = d.read(b, 0, b.length);
                    if (n == C.RESULT_END_OF_INPUT) throw new IOException("file interrotto");
                    synchronized (this) {
                        if (tolto) return;
                        n = (int) Math.min(n, totale - scaricati);
                        o.write(b, 0, n); scaricati += n; notifyAll();
                    }
                }
            }
        } catch (IOException e) {
            synchronized (this) { errore = e; }
        } catch (InterruptedException e) {
            synchronized (this) { errore = new InterruptedIOException(); }
        } finally {
            if (d != null) try { d.close(); } catch (IOException ignorata) { }
            synchronized (this) { attivo = false; notifyAll(); }
        }
    }

    // ---------- lettura per Media3 ----------

    /** Le puntate passano dalla copia, tutto il resto va alla sorgente di prima. */
    static final class Dati implements DataSource {
        private final Context ctx; private final DataSource altro; private final DataSource.Factory rete;
        private Ascolto a; private RandomAccessFile raf; private Uri uri;
        private boolean daAltro;
        private long pos, resta;

        Dati(Context c, DataSource.Factory rete) { ctx = c.getApplicationContext(); this.rete = rete; altro = rete.createDataSource(); }

        @Override public void addTransferListener(@NonNull TransferListener t) { altro.addTransferListener(t); }

        @Override public long open(@NonNull DataSpec spec) throws IOException {
            a = null; uri = spec.uri; pos = spec.position;
            if (spec.key == null || !spec.key.startsWith(PREFISSO)) return apriAltro(spec);
            Ascolto x = di(ctx, spec.key.substring(PREFISSO.length()), spec.uri.toString(), rete);
            x.assicura();
            long tot; String fin; boolean lontano;
            synchronized (x) {
                while (x.totale < 0 && x.attivo) aspetta(x);
                if (x.totale < 0 && !x.impossibile && x.errore != null) throw x.errore;
                tot = x.totale; fin = x.finale; lontano = pos > x.scaricati + LONTANO;
                if (tot > 0) x.letto = pos;
            }
            if (tot < 0 || pos > tot) return apriAltro(spec);
            usata(ctx, x.id);
            resta = spec.length != C.LENGTH_UNSET ? Math.min(spec.length, tot - pos) : tot - pos;
            if (lontano) {
                // dalla rete, e si torna alla copia appena arriva fin qui (solo se è lo stesso file)
                long n;
                try { n = apriAltro(spec.withUri(Uri.parse(fin))); }
                catch (HttpDataSource.InvalidResponseCodeException e) { chiudiAltro(); n = apriAltro(spec); }
                if (n != resta) return n;
            }
            a = x;
            return resta;
        }

        private long apriAltro(DataSpec s) throws IOException { daAltro = true; return altro.open(s); }
        private void chiudiAltro() throws IOException { if (daAltro) { daAltro = false; altro.close(); } }
        private static void aspetta(Ascolto x) throws IOException {
            try { x.wait(1000); } catch (InterruptedException e) { Thread.currentThread().interrupt(); throw new InterruptedIOException(); }
        }

        @Override public int read(@NonNull byte[] b, int off, int len) throws IOException {
            if (a == null) return altro.read(b, off, len);
            if (len == 0) return 0;
            if (resta == 0) return C.RESULT_END_OF_INPUT;
            if (daAltro) {
                boolean arrivata; synchronized (a) { arrivata = a.scaricati > pos; }
                if (!arrivata) {
                    int n = altro.read(b, off, (int) Math.min(len, resta));
                    if (n > 0) { pos += n; resta -= n; synchronized (a) { a.letto = pos; } }
                    return n;
                }
                chiudiAltro();
            }
            long pronti; boolean senzaCopia = false;
            synchronized (a) {
                a.letto = pos;
                while (a.scaricati <= pos) {
                    if (a.cambiato) { senzaCopia = true; break; }
                    if (a.tolto) throw new IOException("copia tolta");
                    if (!a.attivo) { if (a.errore != null) throw a.errore; a.assicura(); }
                    aspetta(a);
                }
                pronti = a.scaricati - pos;
            }
            if (senzaCopia) { // la copia non si può completare: il resto dalla rete, come prima
                a = null;
                apriAltro(new DataSpec.Builder().setUri(uri).setPosition(pos).build());
                return altro.read(b, off, len);
            }
            if (raf == null) raf = new RandomAccessFile(a.audio, "r");
            raf.seek(pos);
            int n = raf.read(b, off, (int) Math.min(len, Math.min(pronti, resta)));
            if (n <= 0) throw new IOException("copia incompleta");
            pos += n; resta -= n;
            return n;
        }

        @Nullable @Override public Uri getUri() { return daAltro ? altro.getUri() : uri; }
        @NonNull @Override public Map<String, List<String>> getResponseHeaders() { return daAltro ? altro.getResponseHeaders() : Collections.emptyMap(); }
        @Override public void close() throws IOException {
            a = null;
            try { if (raf != null) raf.close(); } finally { raf = null; chiudiAltro(); }
        }
    }
}
