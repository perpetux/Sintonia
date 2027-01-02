package com.perpetux.sintonia.player;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Aggiornamento della versione GitHub (mai in quella del Play Store: il permesso REQUEST_INSTALL_PACKAGES
 * viene tolto da android.yml nella variante "play"). Scarica l'APK di una Release ufficiale nella cache e apre
 * l'installatore di Android: la firma è la stessa, quindi si installa sopra senza perdere i dati.
 * L'ultimo tocco su "Aggiorna" lo fa sempre la persona (Android non permette installazioni silenziose).
 */
public class Aggiornamento {

    /** Provider proprio: due provider con la stessa classe (quello di Capacitor) si fonderebbero nel manifest. */
    public static class Provider extends FileProvider {}

    public interface Avanzamento { void pct(int p); }

    // solo gli APK delle Release ufficiali di Sintonia (tag v*) o della pre-release "ultima", con qualunque nome dell'account
    static final String URL_OK = "^https://github\\.com/[A-Za-z0-9-]+/Sintonia/releases/download/(v[0-9.]+|ultima)/sintonia-[0-9.]+-[0-9]+\\.apk$";

    /** Android 8+: la persona deve consentire a Sintonia di installare app. */
    static boolean puoInstallare(Context c) {
        return Build.VERSION.SDK_INT < 26 || c.getPackageManager().canRequestPackageInstalls();
    }

    static void apriPermesso(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + c.getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        c.startActivity(i);
    }

    /** Da chiamare fuori dal thread principale. */
    static void scaricaEInstalla(Context c, String url, Avanzamento av) throws Exception {
        if (url == null || !url.matches(URL_OK)) throw new Exception("indirizzo non valido");
        File dir = new File(c.getCacheDir(), "aggiornamento");
        dir.mkdirs();
        File[] vecchi = dir.listFiles();
        if (vecchi != null) for (File f : vecchi) f.delete();
        File apk = new File(dir, "sintonia.apk");
        scarica(url, apk, av);
        Uri uri = FileProvider.getUriForFile(c, c.getPackageName() + ".aggiornamento", apk);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        c.startActivity(i);
    }

    private static void scarica(String indirizzo, File out, Avanzamento av) throws Exception {
        HttpURLConnection con = null;
        // GitHub rimanda all'host dei file: i rinvii si seguono a mano, solo verso https (max 5)
        for (int salto = 0; ; salto++) {
            if (salto >= 5) throw new Exception("troppi rinvii");
            con = (HttpURLConnection) new URL(indirizzo).openConnection();
            con.setInstanceFollowRedirects(false);
            con.setConnectTimeout(15000);
            con.setReadTimeout(30000);
            int code = con.getResponseCode();
            if (code >= 300 && code < 400) {
                indirizzo = con.getHeaderField("Location");
                con.disconnect();
                if (indirizzo == null || !indirizzo.startsWith("https://")) throw new Exception("rinvio non valido");
                continue;
            }
            if (code != 200) { con.disconnect(); throw new Exception("HTTP " + code); }
            break;
        }
        long tot = con.getContentLengthLong(), fatti = 0;
        int ultimo = -1;
        try (InputStream in = con.getInputStream(); FileOutputStream fo = new FileOutputStream(out)) {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) {
                fo.write(buf, 0, n);
                fatti += n;
                if (tot > 0) {
                    int p = (int) (fatti * 100 / tot);
                    if (p != ultimo) { ultimo = p; av.pct(p); }
                }
            }
        } finally {
            con.disconnect();
        }
        if (tot > 0 && fatti != tot) throw new Exception("scaricamento incompleto");
    }
}
