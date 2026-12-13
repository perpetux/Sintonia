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
    private long pos, resta;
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
        long dim = f.optLong("size", 0); if (dim <= 0) dim = f.optLong("expected_size", 0);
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
                if (r <= 0) return C.RESULT_END_OF_INPUT;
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
