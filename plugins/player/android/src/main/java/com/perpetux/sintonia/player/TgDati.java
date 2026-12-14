package com.perpetux.sintonia.player;

import android.content.Context;
import android.net.Uri;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.annotation.OptIn;
import androidx.media3.common.C;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.BaseDataSource;
import androidx.media3.datasource.DataSource;
import androidx.media3.datasource.DataSpec;
import androidx.media3.datasource.TransferListener;

import org.json.JSONObject;

import java.io.IOException;
import java.io.RandomAccessFile;
import java.util.Map;

/**
 * Audio di Telegram in streaming: indirizzi "tg://<chat>/<messaggio>". TDLib scarica il file a partire dal punto chiesto
 * (anche dopo un salto) e qui si legge il pezzo già arrivato, aspettando il resto. Il file scaricato resta nella cache
 * di TDLib (files/tg-file), quindi il tratto già ascoltato non si riscarica.
 */
@OptIn(markerClass = UnstableApi.class)
final class TgDati extends BaseDataSource {
    private final Context ctx;
    private Uri uri;
    private int fid;
    private long pos, resta, dim;
    private String percorso = "";
    private RandomAccessFile raf;

    TgDati(Context c) { super(true); ctx = c.getApplicationContext(); }

    static boolean eTg(Uri u) { return u != null && "tg".equals(u.getScheme()); }

    @Override
    public long open(@NonNull DataSpec spec) throws IOException {
        uri = spec.uri;
        transferInitializing(spec);
        Tg t = Tg.di(ctx);
        if (!Tg.disponibile()) throw new IOException("Telegram non disponibile");
        t.aspettaPronto(20_000);
        JSONObject f = fileDelMessaggio(t, uri);
        fid = f.optInt("id");
        dim = f.optLong("size", 0); if (dim <= 0) dim = f.optLong("expected_size", 0);
        pos = spec.position;
        resta = spec.length != C.LENGTH_UNSET ? spec.length : dim > 0 ? dim - pos : C.LENGTH_UNSET;
        JSONObject loc = f.optJSONObject("local");
        percorso = loc != null ? loc.optString("path", "") : "";
        boolean completo = loc != null && loc.optBoolean("is_downloading_completed");
        if (!completo) scarica(t);
        transferStarted(spec);
        return resta;
    }

    /** id del file dal messaggio (gli id dei file valgono per la sessione di TDLib, quelli dei messaggi restano). */
    static JSONObject fileDelMessaggio(Tg t, Uri u) throws IOException {
        String chat = u.getHost(), msg = u.getLastPathSegment();
        try {
            JSONObject q = new JSONObject().put("@type", "getMessage").put("chat_id", Long.parseLong(chat)).put("message_id", Long.parseLong(msg));
            JSONObject m = t.chiediSync(q, 20_000), c = m.optJSONObject("content");
            if (c == null) throw new IOException("messaggio senza file");
            JSONObject x = c.optJSONObject("audio");
            if (x != null) return x.getJSONObject("audio");
            x = c.optJSONObject("document");
            if (x != null) return x.getJSONObject("document");
            throw new IOException("messaggio senza audio");
        } catch (IOException e) { throw e; } catch (Exception e) { throw new IOException(e); }
    }

    private void scarica(Tg t) throws IOException {
        try {
            t.chiediSync(new JSONObject().put("@type", "downloadFile").put("file_id", fid).put("priority", 32)
                    .put("offset", pos).put("limit", 0).put("synchronous", false), 20_000);
        } catch (IOException e) { throw e; } catch (Exception e) { throw new IOException(e); }
    }

    @Override
    public int read(@NonNull byte[] buf, int off, int len) throws IOException {
        if (len == 0) return 0;
        if (resta == 0) return C.RESULT_END_OF_INPUT;
        Tg t = Tg.di(ctx);
        long fine = System.currentTimeMillis() + 60_000, rifatto = System.currentTimeMillis();
        while (true) {
            long pronti = prefisso(t);
            if (pronti > 0) {
                if (raf == null) apri(t);
                int n = (int) Math.min(len, Math.min(pronti, resta == C.LENGTH_UNSET ? Long.MAX_VALUE : resta));
                raf.seek(pos);
                int r = raf.read(buf, off, n);
                if (r <= 0) {
                    // il file sul telefono è più corto di quanto dice TDLib (spostato al termine del download, riscritto):
                    // mai "fine" prima della dimensione vera, si riapre e si riprova
                    if (dim > 0 && pos < dim) { if (System.currentTimeMillis() > fine) throw new IOException("Telegram: file incompleto"); try { raf.close(); } catch (Exception ignorata) { } raf = null; percorso = ""; t.aspettaFile(300); continue; }
                    return C.RESULT_END_OF_INPUT;
                }
                pos += r; if (resta != C.LENGTH_UNSET) resta -= r;
                bytesTransferred(r);
                return r;
            }
            if (System.currentTimeMillis() > fine) throw new IOException("Telegram: dati non arrivati");
            // download fermo (rete caduta, TDLib riavviato): si richiede dal punto in cui si è
            if (System.currentTimeMillis() - rifatto > 10_000) { scarica(t); rifatto = System.currentTimeMillis(); }
            t.aspettaFile(500);
        }
    }

    /** byte già scaricati a partire dalla posizione attuale */
    private long prefisso(Tg t) throws IOException {
        try {
            JSONObject r = t.chiediSync(new JSONObject().put("@type", "getFileDownloadedPrefixSize").put("file_id", fid).put("offset", pos), 10_000);
            return r.optLong("count", r.optLong("size", 0));
        } catch (IOException e) { throw e; } catch (Exception e) { throw new IOException(e); }
    }

    private void apri(Tg t) throws IOException {
        if (percorso.isEmpty()) {
            try {
                JSONObject f = t.chiediSync(new JSONObject().put("@type", "getFile").put("file_id", fid), 10_000);
                JSONObject loc = f.optJSONObject("local"); percorso = loc != null ? loc.optString("path", "") : "";
            } catch (IOException e) { throw e; } catch (Exception e) { throw new IOException(e); }
        }
        if (percorso.isEmpty()) throw new IOException("Telegram: file senza percorso");
        raf = new RandomAccessFile(percorso, "r");
    }

    @Nullable @Override
    public Uri getUri() { return uri; }

    @Override
    public void close() throws IOException {
        uri = null;
        if (raf != null) { try { raf.close(); } finally { raf = null; transferEnded(); } }
    }

    /** File di Telegram letto a pezzi (per i capitoli): TDLib scarica solo i tratti chiesti (intestazioni, indice). */
    static final class Pezzi implements CapitoliFile.Fonte, java.io.Closeable {
        private final Tg t; private final int fid; private final long dim; private String percorso; private RandomAccessFile raf;
        Pezzi(Tg t, JSONObject f) {
            this.t = t; fid = f.optInt("id");
            long d = f.optLong("size", 0); dim = d > 0 ? d : f.optLong("expected_size", 0);
            JSONObject loc = f.optJSONObject("local"); percorso = loc != null ? loc.optString("path", "") : "";
        }
        @Override public long size() { return dim; }
        @Override public int read(java.nio.ByteBuffer b, long pos) throws Exception {
            if (dim > 0 && pos >= dim) return -1;
            int n = (int) Math.min(b.remaining(), dim > 0 ? dim - pos : b.remaining());
            if (n <= 0) return -1;
            JSONObject pr = t.chiediSync(new JSONObject().put("@type", "getFileDownloadedPrefixSize").put("file_id", fid).put("offset", pos), 10_000);
            if (pr.optLong("size", 0) < n) {
                JSONObject f = t.chiediSync(new JSONObject().put("@type", "downloadFile").put("file_id", fid).put("priority", 16)
                        .put("offset", pos).put("limit", n).put("synchronous", true), 90_000);
                JSONObject loc = f.optJSONObject("local"); String p = loc != null ? loc.optString("path", "") : "";
                if (!p.isEmpty() && !p.equals(percorso)) { percorso = p; if (raf != null) { raf.close(); raf = null; } }
            }
            if (percorso.isEmpty()) {
                JSONObject f = t.chiediSync(new JSONObject().put("@type", "getFile").put("file_id", fid), 10_000);
                JSONObject loc = f.optJSONObject("local"); percorso = loc != null ? loc.optString("path", "") : "";
                if (percorso.isEmpty()) return -1;
            }
            if (raf == null) raf = new RandomAccessFile(percorso, "r");
            java.nio.ByteBuffer parte = b.duplicate(); parte.limit(parte.position() + n);
            int r = raf.getChannel().read(parte, pos);
            if (r > 0) b.position(b.position() + r);
            return r;
        }
        @Override public void close() { if (raf != null) { try { raf.close(); } catch (Exception ignorata) { } raf = null; } }
    }

    /** Capitoli di un file di Telegram ("tg://chat/messaggio"); nome = nome del file, per il formato. */
    static org.json.JSONArray capitoli(Context c, Uri u, String nome) {
        try {
            Tg t = Tg.di(c);
            t.aspettaPronto(20_000);
            try (Pezzi p = new Pezzi(t, fileDelMessaggio(t, u))) { return CapitoliFile.leggi(p, nome); }
        } catch (Exception e) { return new org.json.JSONArray(); }
    }

    /** Sceglie la sorgente: "tg://" a TgDati, il resto a quella normale (http, file, content). */
    static final class Scelta implements DataSource {
        private final DataSource normale; private final TgDati tg; private DataSource att;
        Scelta(DataSource normale, TgDati tg) { this.normale = normale; this.tg = tg; }
        @Override public void addTransferListener(@NonNull TransferListener l) { normale.addTransferListener(l); tg.addTransferListener(l); }
        @Override public long open(@NonNull DataSpec s) throws IOException { att = eTg(s.uri) ? tg : normale; return att.open(s); }
        @Override public int read(@NonNull byte[] b, int o, int n) throws IOException { return att.read(b, o, n); }
        @Nullable @Override public Uri getUri() { return att != null ? att.getUri() : null; }
        @NonNull @Override public Map<String, java.util.List<String>> getResponseHeaders() { return att != null ? att.getResponseHeaders() : java.util.Collections.emptyMap(); }
        @Override public void close() throws IOException { if (att != null) { try { att.close(); } finally { att = null; } } }
    }
}
