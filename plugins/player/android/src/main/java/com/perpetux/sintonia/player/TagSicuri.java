package com.perpetux.sintonia.player;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.provider.MediaStore;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Riscrittura di un file musicale senza il rischio di perderlo (2026-12-25): riscrivere vuol dire svuotarlo, quindi prima se ne
 * tiene una copia intera in files/tag-originali. Dopo la scrittura il file si rilegge e si confronta; se non torna si rimette
 * l'originale. La copia si cancella solo quando il file sul telefono è a posto: se l'app viene chiusa a metà, si riprende dopo.
 * Per ogni file: "<id>.audio" (la copia) e "<id>.txt" (il percorso, scritto a copia finita: senza, la copia è incompleta).
 */
final class TagSicuri {
    private static final long MARGINE = 20L * 1024 * 1024;

    private TagSicuri() { }

    private static File cartella(Context c) {
        File d = new File(c.getFilesDir(), "tag-originali");
        if (!d.isDirectory()) d.mkdirs();
        return d;
    }
    private static File copia(Context c, long id) { return new File(cartella(c), id + ".audio"); }
    private static File nota(Context c, long id) { return new File(cartella(c), id + ".txt"); }

    static Uri uri(long id) { return ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id); }

    static void versa(InputStream in, OutputStream out) throws IOException {
        byte[] buf = new byte[64 * 1024];
        int n;
        while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
    }

    private static void copiaFile(File da, File a) throws IOException {
        try (InputStream in = new FileInputStream(da); FileOutputStream out = new FileOutputStream(a)) {
            versa(in, out);
            out.getFD().sync();
        }
    }

    private static boolean uguali(ContentResolver cr, Uri u, File f) {
        try (InputStream a = new BufferedInputStream(cr.openInputStream(u), 64 * 1024);
             InputStream b = new BufferedInputStream(new FileInputStream(f), 64 * 1024)) {
            int x, y;
            do { x = a.read(); y = b.read(); if (x != y) return false; } while (x != -1);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private static void scrivi(ContentResolver cr, Uri u, File da) throws IOException {
        try (InputStream in = new FileInputStream(da); OutputStream out = cr.openOutputStream(u, "wt")) {
            if (out == null) throw new IOException("file non scrivibile");
            versa(in, out);
        }
    }

    /** Mette nuovo al posto del file; originale è la copia appena letta, identica al file di adesso. */
    static void sostituisci(Context c, long id, String percorso, File originale, File nuovo) throws IOException {
        ContentResolver cr = c.getContentResolver();
        Uri u = uri(id);
        if (nuovo.length() <= 0) throw new IOException("file vuoto");
        if (cartella(c).getUsableSpace() < originale.length() + MARGINE) throw new IOException("spazio");
        File dove = percorso == null ? null : new File(percorso).getParentFile();
        long libero = dove == null ? 0 : dove.getUsableSpace(); // 0 = non si sa
        if (libero > 0 && libero < nuovo.length() - originale.length() + MARGINE) throw new IOException("spazio");

        File copia = copia(c, id), nota = nota(c, id);
        nota.delete();
        copiaFile(originale, copia);
        if (copia.length() != originale.length()) { copia.delete(); throw new IOException("copia non riuscita"); }
        try (FileOutputStream out = new FileOutputStream(nota)) {
            out.write(String.valueOf(percorso).getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        }

        IOException errore = null;
        try {
            scrivi(cr, u, nuovo);
            if (!uguali(cr, u, nuovo)) errore = new IOException("riletto diverso");
        } catch (Exception e) {
            errore = new IOException("scrittura: " + e);
        }
        if (errore != null) {
            boolean rimesso = rimetti(c, id);
            throw new IOException(errore.getMessage() + (rimesso ? "" : " (originale conservato)"));
        }
        nota.delete();
        copia.delete();
    }

    private static boolean rimetti(Context c, long id) {
        File copia = copia(c, id);
        try {
            scrivi(c.getContentResolver(), uri(id), copia);
        } catch (Exception e) {
            // può essere stato scritto in parte: decide il confronto
        }
        if (!uguali(c.getContentResolver(), uri(id), copia)) return false;
        nota(c, id).delete();
        copia.delete();
        return true;
    }

    /** File rimasti a metà: id con una copia intera e con lo stesso percorso di allora (gli id si possono riassegnare). */
    static List<Long> sospesi(Context c) {
        List<Long> l = new ArrayList<>();
        File[] f = cartella(c).listFiles();
        if (f == null) return l;
        for (File x : f) {
            String n = x.getName();
            if (!n.endsWith(".audio")) continue;
            long id;
            try { id = Long.parseLong(n.substring(0, n.length() - 6)); } catch (NumberFormatException e) { continue; }
            File nota = nota(c, id);
            if (!nota.isFile()) { x.delete(); continue; } // copia interrotta: il file del telefono non era ancora stato toccato
            if (stessoFile(c, id, nota)) l.add(id);
        }
        return l;
    }

    private static boolean stessoFile(Context c, long id, File nota) {
        String p;
        try (InputStream in = new FileInputStream(nota)) {
            java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
            versa(in, b);
            p = new String(b.toByteArray(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            return false;
        }
        try (Cursor k = c.getContentResolver().query(uri(id), new String[]{ MediaStore.Audio.Media.DATA }, null, null, null)) {
            return k != null && k.moveToFirst() && p.equals(String.valueOf(k.getString(0)));
        } catch (Exception e) {
            return false;
        }
    }

    /** Rimette gli originali dei file rimasti a metà; senza il permesso di scrittura non cambia niente e si riprova. */
    static void riprendi(Context c) {
        for (long id : sospesi(c)) rimetti(c, id);
    }
}
