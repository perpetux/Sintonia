package com.perpetux.sintonia.player;

import android.content.Context;

import androidx.annotation.NonNull;
import androidx.annotation.OptIn;
import androidx.media3.common.C;
import androidx.media3.common.audio.BaseAudioProcessor;
import androidx.media3.common.util.UnstableApi;

import java.nio.ByteBuffer;
import java.nio.ShortBuffer;

/**
 * Equalizzatore nella catena audio di Media3 (non usa gli effetti del telefono, che su molti modelli mancano o cambiano).
 * Una curva per tipo di ascolto, "musica", "parlato" (podcast e audiolibri) e "radio", nelle preferenze: valgono anche
 * quando la riproduzione parte da Android Auto o dalle cuffie ad app chiusa.
 */
@OptIn(markerClass = UnstableApi.class)
final class Equalizzatore extends BaseAudioProcessor {
    static final String[] TIPI = { "musica", "parlato", "radio" };
    private static volatile double[] scelti = new double[Filtri.N]; // tutti a zero = spento
    private static String tipoOra = "";
    static volatile boolean inUso; // vero se l'ultimo pezzo di audio è passato dai filtri (per le prove)

    private Filtri filtri;
    private double[] ultimi;
    private short[] lavoro = new short[0];

    /** g = dieci guadagni in dB separati da virgola; vuoto = spento. */
    static void salva(Context c, String tipo, String g) {
        c.getSharedPreferences("sintonia", 0).edit().putString("eq-" + tipo, g).apply();
        if (tipo.equals(tipoOra)) scelti = leggi(g);
    }

    static void perTipo(Context c, String tipo) {
        tipoOra = tipo;
        scelti = leggi(c.getSharedPreferences("sintonia", 0).getString("eq-" + tipo, ""));
    }

    private static double[] leggi(String g) {
        double[] r = new double[Filtri.N];
        String[] p = g == null || g.isEmpty() ? new String[0] : g.split(",");
        for (int i = 0; i < p.length && i < r.length; i++) try { r[i] = Double.parseDouble(p[i]); } catch (NumberFormatException e) { r[i] = 0; }
        return Filtri.ripulisci(r);
    }

    @NonNull @Override
    protected AudioFormat onConfigure(@NonNull AudioFormat f) {
        return f.encoding == C.ENCODING_PCM_16BIT ? f : AudioFormat.NOT_SET; // altri formati: passano com'erano
    }

    @Override
    public void queueInput(@NonNull ByteBuffer in) {
        int byteN = in.remaining();
        if (byteN == 0) return;
        ByteBuffer out = replaceOutputBuffer(byteN);
        double[] g = scelti;
        if (filtri == null) { filtri = new Filtri(inputAudioFormat.sampleRate, inputAudioFormat.channelCount); filtri.imposta(g, true); ultimi = g; }
        else if (g != ultimi) { filtri.imposta(g, false); ultimi = g; }
        inUso = !filtri.piatto();
        if (!inUso) { out.put(in); out.flip(); return; }
        int n = byteN / 2;
        if (lavoro.length < n) lavoro = new short[n];
        ShortBuffer s = in.asShortBuffer();
        s.get(lavoro, 0, n);
        in.position(in.limit());
        filtri.elabora(lavoro, n);
        out.asShortBuffer().put(lavoro, 0, n);
        out.position(0);
        out.limit(byteN);
    }

    // formato nuovo o salto: si riparte dalla curva già pronta, senza residui del suono di prima
    @Override protected void onFlush() { filtri = null; }
    @Override protected void onReset() { filtri = null; lavoro = new short[0]; }
}
