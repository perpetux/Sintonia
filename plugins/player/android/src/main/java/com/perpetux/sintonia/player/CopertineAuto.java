package com.perpetux.sintonia.player;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.ParcelFileDescriptor;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Copertine per Android Auto, che accetta solo immagini servite dal telefono (content://): né indirizzi internet né file dell'app.
 * Sola lettura, aperto alle altre app perché lo legge l'auto: si possono chiedere soltanto le copertine degli elenchi appena
 * costruiti (l'indirizzo contiene un'impronta, non un percorso o un sito). La miniatura resta in cache/copertine-auto.
 */
public class CopertineAuto extends ContentProvider {
    private static final Map<String, String> FONTI = new ConcurrentHashMap<>();
    private static final int LATO = 400;

    static Uri per(Context c, String fonte) {
        String f = fonte.startsWith("file://") ? Uri.parse(fonte).getPath() : fonte, k = f;
        if (f != null && f.startsWith("/")) k = f + "|" + new File(f).lastModified(); // copertina cambiata = indirizzo nuovo
        String id = impronta(String.valueOf(k));
        FONTI.put(id, String.valueOf(f));
        return Uri.parse("content://" + c.getPackageName() + ".copertineauto/" + id);
    }

    private static String impronta(String s) {
        try {
            StringBuilder b = new StringBuilder();
            for (byte x : java.security.MessageDigest.getInstance("SHA-256").digest(s.getBytes("UTF-8"))) b.append(String.format("%02x", x));
            return b.toString();
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    private static File cartella(Context c) { return new File(c.getCacheDir(), "copertine-auto"); }

    /** Restano le 500 usate per ultime. */
    static void pulisci(Context c) {
        File[] l = cartella(c).listFiles();
        if (l == null || l.length <= 500) return;
        final Map<File, Long> t = new java.util.HashMap<>();
        for (File f : l) t.put(f, f.lastModified());
        java.util.Arrays.sort(l, (a, b) -> Long.compare(t.get(b), t.get(a)));
        for (int i = 500; i < l.length; i++) l[i].delete();
    }

    @Override public ParcelFileDescriptor openFile(Uri uri, String modo) throws FileNotFoundException {
        String id = uri.getLastPathSegment();
        Context c = getContext();
        if (c == null || id == null || !id.matches("[0-9a-f]{64}") || !"r".equals(modo)) throw new FileNotFoundException("copertina");
        File f = new File(cartella(c), id);
        if (f.length() == 0) {
            String fonte = FONTI.get(id);
            if (fonte == null) throw new FileNotFoundException("copertina");
            try { prepara(c, fonte, f); } catch (Exception | OutOfMemoryError e) { throw new FileNotFoundException("copertina"); }
        } else f.setLastModified(System.currentTimeMillis());
        return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
    }

    private static void prepara(Context c, String fonte, File out) throws Exception {
        byte[] b;
        try (InputStream in = apri(c, fonte)) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] p = new byte[16384]; int n;
            while ((n = in.read(p)) > 0) { o.write(p, 0, n); if (o.size() > 15_000_000) throw new Exception("troppo grande"); }
            b = o.toByteArray();
        }
        BitmapFactory.Options op = new BitmapFactory.Options();
        op.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(b, 0, b.length, op);
        int lato = Math.max(op.outWidth, op.outHeight);
        if (lato <= 0) throw new Exception("non è un'immagine");
        op.inJustDecodeBounds = false;
        op.inSampleSize = 1;
        while (lato / (op.inSampleSize * 2) >= LATO) op.inSampleSize *= 2;
        Bitmap m = BitmapFactory.decodeByteArray(b, 0, b.length, op);
        if (m == null) throw new Exception("non è un'immagine");
        lato = Math.max(m.getWidth(), m.getHeight());
        if (lato > LATO) m = Bitmap.createScaledBitmap(m, Math.max(1, m.getWidth() * LATO / lato), Math.max(1, m.getHeight() * LATO / lato), true);
        out.getParentFile().mkdirs();
        File tmp = File.createTempFile("cop", ".tmp", out.getParentFile()); // due richieste insieme non si pestano
        try (FileOutputStream o = new FileOutputStream(tmp)) { m.compress(m.hasAlpha() ? Bitmap.CompressFormat.PNG : Bitmap.CompressFormat.JPEG, 88, o); }
        if (!tmp.renameTo(out)) { tmp.delete(); throw new Exception("rinomina"); }
    }

    private static InputStream apri(Context c, String fonte) throws Exception {
        if (fonte.startsWith("/")) return new FileInputStream(fonte);
        if (fonte.startsWith("content://")) return c.getContentResolver().openInputStream(Uri.parse(fonte));
        String u = fonte;
        for (int salti = 0; salti < 6; salti++) {
            HttpURLConnection con = (HttpURLConnection) new URL(u).openConnection();
            con.setInstanceFollowRedirects(false);
            con.setConnectTimeout(8000);
            con.setReadTimeout(10000);
            con.setRequestProperty("User-Agent", "Sintonia/1.0 (Android; podcast)");
            int code = con.getResponseCode();
            if (code >= 300 && code < 400) { String dove = con.getHeaderField("Location"); con.disconnect(); u = new URL(new URL(u), dove).toString(); continue; }
            if (code != 200) { con.disconnect(); throw new Exception("HTTP " + code); }
            return con.getInputStream();
        }
        throw new Exception("troppi rimandi");
    }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri uri) { return "image/*"; }
    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) { return null; }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
