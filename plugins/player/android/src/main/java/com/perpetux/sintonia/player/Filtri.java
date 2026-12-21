package com.perpetux.sintonia.player;

/**
 * Equalizzatore a 10 bande (filtri a campana RBJ in cascata), senza dipendenze da Android.
 * I guadagni raggiungono il valore scelto a piccoli passi (niente scatti nell'audio) e il volume si abbassa da solo
 * quanto il punto più alto della curva, così le bande alzate non distorcono.
 */
final class Filtri {
    static final double[] FREQ = { 31.25, 62.5, 125, 250, 500, 1000, 2000, 4000, 8000, 16000 };
    static final int N = FREQ.length;
    static final double MAX = 12;
    private static final double Q = 1.41, PASSO = 0.1; // dB al massimo ogni BLOCCO campioni
    private static final int BLOCCO = 64;

    private final int fs, canali;
    private final double[] ora = new double[N];            // guadagni in uso, in dB
    private double voluto[] = new double[N], pre, preVoluto; // pre: abbassamento generale, in dB
    private final double[][] k = new double[N][5];         // b0 b1 b2 a1 a2
    private final double[][][] z;                          // stato: banda, canale, 2
    private double scala = 1;

    Filtri(int fs, int canali) { this.fs = fs; this.canali = canali; z = new double[N][canali][2]; }

    static double[] ripulisci(double[] g) {
        double[] r = new double[N];
        for (int i = 0; g != null && i < N && i < g.length; i++) r[i] = Double.isNaN(g[i]) ? 0 : Math.max(-MAX, Math.min(MAX, g[i]));
        return r;
    }

    void imposta(double[] g, boolean subito) {
        voluto = ripulisci(g);
        preVoluto = -Math.max(0, picco(voluto, fs));
        if (subito) { System.arraycopy(voluto, 0, ora, 0, N); pre = preVoluto; calcola(); }
    }

    /** Vero se il suono esce identico: nessuna banda attiva né in arrivo. */
    boolean piatto() {
        if (pre != 0 || preVoluto != 0) return false;
        for (int i = 0; i < N; i++) if (ora[i] != 0 || voluto[i] != 0) return false;
        return true;
    }

    private static void banda(double f, double db, int fs, double[] c) {
        if (db == 0 || f >= fs * 0.49) { c[0] = 1; c[1] = c[2] = c[3] = c[4] = 0; return; } // banda oltre la metà del campionamento
        double a = Math.pow(10, db / 40), w = 2 * Math.PI * f / fs, al = Math.sin(w) / (2 * Q), cs = Math.cos(w), a0 = 1 + al / a;
        c[0] = (1 + al * a) / a0; c[1] = -2 * cs / a0; c[2] = (1 - al * a) / a0; c[3] = -2 * cs / a0; c[4] = (1 - al / a) / a0;
    }

    /** Guadagno complessivo in dB alla frequenza f. */
    static double risposta(double[] g, double f, int fs) {
        double w = 2 * Math.PI * f / fs, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w), db = 0;
        double[] c = new double[5];
        for (int i = 0; i < N; i++) {
            if (g[i] == 0) continue;
            banda(FREQ[i], g[i], fs, c);
            double nr = c[0] + c[1] * c1 + c[2] * c2, ni = -(c[1] * s1 + c[2] * s2), dr = 1 + c[3] * c1 + c[4] * c2, di = -(c[3] * s1 + c[4] * s2);
            db += 10 * Math.log10((nr * nr + ni * ni) / (dr * dr + di * di));
        }
        return db;
    }

    static double picco(double[] g, int fs) {
        double m = 0;
        for (double f = 20; f < Math.min(20000, fs / 2.0); f *= 1.06) m = Math.max(m, risposta(g, f, fs));
        return m;
    }

    private static double verso(double da, double a) { return Math.abs(a - da) <= PASSO ? a : da + Math.signum(a - da) * PASSO; }

    private void calcola() {
        for (int i = 0; i < N; i++) banda(FREQ[i], ora[i], fs, k[i]);
        scala = Math.pow(10, pre / 20);
    }

    private void avanza() {
        boolean cambia = pre != preVoluto;
        pre = verso(pre, preVoluto);
        for (int i = 0; i < N; i++) if (ora[i] != voluto[i]) { ora[i] = verso(ora[i], voluto[i]); cambia = true; }
        if (cambia) calcola();
    }

    /** Campioni a 16 bit intrecciati per canale, elaborati sul posto; n = numero di campioni (tutti i canali). */
    void elabora(short[] x, int n) {
        for (int da = 0; da < n; da += BLOCCO * canali) {
            avanza();
            int fine = Math.min(n, da + BLOCCO * canali);
            for (int c = 0; c < canali; c++) {
                for (int j = da + c; j < fine; j += canali) {
                    double v = x[j] * scala;
                    for (int b = 0; b < N; b++) {
                        double[] q = k[b], s = z[b][c];
                        if (ora[b] == 0 && s[0] == 0 && s[1] == 0) continue;
                        double y = q[0] * v + s[0];
                        s[0] = q[1] * v - q[3] * y + s[1];
                        s[1] = q[2] * v - q[4] * y;
                        v = y;
                    }
                    x[j] = (short) Math.max(-32768, Math.min(32767, Math.round(v)));
                }
                // code quasi mute: azzerate (i numeri piccolissimi rallentano il processore)
                for (int b = 0; b < N; b++) { double[] s = z[b][c]; if (Math.abs(s[0]) < 1e-6 && Math.abs(s[1]) < 1e-6) s[0] = s[1] = 0; }
            }
        }
    }
}
