package com.perpetux.sintonia.player;

import android.content.Context;
import android.net.Uri;
import android.os.Bundle;

import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.util.ArrayList;
import java.util.List;

/**
 * Libreria per Android Auto (e per chi sfoglia la sessione): l'app scrive files/auto.json, qui si costruisce l'albero
 * e si trasforma un id scelto in auto in qualcosa da suonare. Auto mostra al massimo 4 schede: Home (prima le puntate nuove dei
 * podcast con la notifica o preferiti, poi puntate iniziate, libri in corso e musica recente, mescolati dal più recente) · Podcast (Coda, Novità, Scaricate, poi i podcast) ·
 * Audiolibri · Musica (liste recenti e Radio) oppure solo Radio.
 * In più: recenti: [id], musica: [{id: "mus:…", t, a, img, brani: [{id, url, titolo, artista, album, img}], i, pos}].
 * Notifiche: avvisati: [pid] con il campanello, avvisate: [eid] nuove da ascoltare, preferiti/preferite: lo stesso per i
 * podcast preferiti, evidenza: [eid] nuove di entrambi (in cima alla Home), noti: {eid: 1} puntate recenti che l'app
 * conosce. Quelle trovate da ControlloWorker ad app chiusa stanno in files/avvisi-nuove.json e si uniscono qui finché l'app
 * non le conosce: chi riceve la notifica e sale in auto trova la puntata anche senza aver aperto l'app.
 * auto.json = { t: {coda, novita, scaricate, podcast, radio, libri} (nomi nella lingua dell'app),
 *               ep: {eid: {t, p, img, url, pos, dur}}, coda: [eid], novita: [eid], scaricate: [eid],
 *               podcast: [{id, t, img, ep: [eid]}], radio: [{id, t, url, img, hls}], libri: [{id, t, a, img, file: [{url, t}], i, pos}] }
 */
final class AutoLibreria {
    private AutoLibreria() { }

    static final String RADICE = "radice";
    private static JSONObject dati;
    private static long letto, lettoAvv;

    static synchronized JSONObject dati(Context c) {
        File f = new File(c.getFilesDir(), "auto.json"), av = new File(c.getFilesDir(), AVVISATE);
        if (!f.exists()) return dati = new JSONObject();
        if (dati != null && f.lastModified() == letto && av.lastModified() == lettoAvv) return dati;
        long tf = f.lastModified(), ta = av.lastModified();
        try { dati = new JSONObject(ControlloWorker.leggiFile(f)); letto = tf; lettoAvv = ta; } catch (Exception e) { return dati = new JSONObject(); }
        try { unisciAvvisate(dati, leggiAvvisate(c)); } catch (Exception ignorata) { }
        return dati;
    }

    // ---------- puntate notificate ad app chiusa ----------
    static final String AVVISATE = "avvisi-nuove.json";
    private static final long SCADE = 14 * 86400000L;

    /** Stesso id che l'app darà alla puntata leggendo il feed ('e' + FNV-1a di "pid|guid" in base 36, base.js). */
    static String idPuntata(String pid, String guid) {
        String s = pid + "|" + guid;
        int h = 0x811c9dc5;
        for (int i = 0; i < s.length(); i++) { h ^= s.charAt(i); h *= 0x01000193; }
        return "e" + Long.toString(h & 0xffffffffL, 36);
    }

    static JSONObject avvisata(String pid, String podcast, ControlloWorker.Uscita u) throws org.json.JSONException {
        return new JSONObject().put("id", idPuntata(pid, u.guid)).put("pid", pid).put("guid", u.guid).put("t", u.titolo != null ? u.titolo : podcast)
                .put("p", podcast).put("img", u.img).put("url", u.url).put("dur", u.dur).put("data", u.data > 0 ? u.data : System.currentTimeMillis())
                .put("quando", System.currentTimeMillis());
    }

    private static List<JSONObject> leggiAvvisate(Context c) {
        List<JSONObject> l = new ArrayList<>();
        File f = new File(c.getFilesDir(), AVVISATE);
        if (!f.exists()) return l;
        try {
            JSONArray a = new JSONArray(ControlloWorker.leggiFile(f));
            for (int i = 0; i < a.length(); i++) {
                JSONObject e = a.optJSONObject(i);
                if (e != null && System.currentTimeMillis() - e.optLong("quando") < SCADE) l.add(e);
            }
        } catch (Exception ignorata) { }
        return l;
    }

    /** Aggiunge le puntate appena notificate (le più recenti davanti, al massimo 60) e aggiorna l'auto collegata. */
    static synchronized void aggiungiAvvisate(Context c, List<JSONObject> nuove) throws Exception {
        List<JSONObject> l = new ArrayList<>(nuove);
        java.util.Set<String> ids = new java.util.HashSet<>();
        for (JSONObject e : nuove) ids.add(e.optString("id"));
        for (JSONObject e : leggiAvvisate(c)) if (ids.add(e.optString("id"))) l.add(e);
        l.sort((a, b) -> Long.compare(b.optLong("data"), a.optLong("data")));
        JSONArray a = new JSONArray();
        for (int i = 0; i < l.size() && i < 60; i++) a.put(l.get(i));
        ControlloWorker.scriviFile(new File(c.getFilesDir(), AVVISATE), a.toString());
        cambiata();
    }

    /** Quelle ascoltate (anche solo in parte) dall'auto. */
    static synchronized List<JSONObject> avvisateToccate(Context c) {
        List<JSONObject> l = new ArrayList<>();
        android.content.SharedPreferences pos = c.getSharedPreferences(PlaybackService.POSIZIONI, 0), fin = c.getSharedPreferences(PlaybackService.FINITE, 0);
        for (JSONObject e : leggiAvvisate(c)) { String id = e.optString("id"); if (pos.contains(id) || fin.contains(id)) l.add(e); }
        return l;
    }

    private static JSONArray davanti(List<String> prima, JSONArray poi) {
        JSONArray a = new JSONArray();
        for (String s : prima) a.put(s);
        for (int i = 0; poi != null && i < poi.length(); i++) a.put(poi.optString(i));
        return a;
    }

    private static void unisciAvvisate(JSONObject d, List<JSONObject> extra) throws org.json.JSONException {
        JSONObject ep = d.optJSONObject("ep"), noti = d.optJSONObject("noti");
        if (ep == null || noti == null || extra.isEmpty()) return;
        java.util.Set<String> con = insieme(d.optJSONArray("avvisati"));
        java.util.Set<String> pref = insieme(d.optJSONArray("preferiti"));
        List<String> nuove = new ArrayList<>(), delPref = new ArrayList<>();
        JSONArray pod = d.optJSONArray("podcast");
        for (JSONObject e : extra) {
            String id = e.optString("id"), pid = e.optString("pid");
            if (noti.has(id) || ep.has(id) || !con.contains(pid)) continue;
            for (int i = 0; pod != null && i < pod.length(); i++) {
                JSONObject p = pod.optJSONObject(i);
                if (p == null || !pid.equals(p.optString("id"))) continue;
                if (!e.optString("img").startsWith("http")) e.put("img", p.optString("img"));
                List<String> una = new ArrayList<>(); una.add(id);
                p.put("ep", davanti(una, p.optJSONArray("ep"))).put("n", p.optInt("n") + 1);
            }
            ep.put(id, e);
            nuove.add(id);
            if (pref.contains(pid)) delPref.add(id);
        }
        if (nuove.isEmpty()) return;
        d.put("avvisate", davanti(nuove, d.optJSONArray("avvisate")));
        d.put("evidenza", davanti(nuove, d.optJSONArray("evidenza")));
        d.put("preferite", davanti(delPref, d.optJSONArray("preferite")));
        d.put("novita", davanti(nuove, d.optJSONArray("novita")));
    }

    private static java.util.Set<String> insieme(JSONArray a) {
        java.util.Set<String> s = new java.util.HashSet<>();
        for (int i = 0; a != null && i < a.length(); i++) s.add(a.optString(i));
        return s;
    }

    /** L'auto (o chi sfoglia) rilegge gli elenchi. */
    static void cambiata() {
        new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> { // la sessione si usa dal thread principale
            if (PlaybackService.session instanceof androidx.media3.session.MediaLibraryService.MediaLibrarySession)
                for (String k : new String[]{ RADICE, "recenti", "coda", "novita", "preferite", "scaricate", "podcast", "radio", "libri", "musica" })
                    ((androidx.media3.session.MediaLibraryService.MediaLibrarySession) PlaybackService.session).notifyChildrenChanged(k, 0, null);
        });
    }

    /** Finita in auto e non ancora segnata dall'app: non è più nuova. */
    private static boolean finita(Context c, JSONObject d, String eid) {
        if (c.getSharedPreferences(PlaybackService.FINITE, 0).contains(eid)) return true;
        JSONObject ep = d.optJSONObject("ep"), e = ep != null ? ep.optJSONObject(eid) : null;
        long dur = e != null ? (long) (e.optDouble("dur", 0) * 1000) : 0;
        return dur > 60000 && posizione(c, eid) > dur - 30000;
    }

    static final String GRUPPO = "android.media.browse.CONTENT_STYLE_GROUP_TITLE_HINT";

    /** Titolo del gruppo sotto cui Auto mostra la voce (gruppi = voci vicine con lo stesso titolo). */
    private static MediaItem gruppo(MediaItem m, String titolo) {
        Bundle b = m.mediaMetadata.extras != null ? new Bundle(m.mediaMetadata.extras) : new Bundle();
        b.putString(GRUPPO, titolo);
        return m.buildUpon().setMediaMetadata(m.mediaMetadata.buildUpon().setExtras(b).build()).build();
    }

    private static Bundle stile(int figli) {
        Bundle b = new Bundle();
        b.putInt("android.media.browse.CONTENT_STYLE_BROWSABLE_HINT", figli);
        b.putInt("android.media.browse.CONTENT_STYLE_PLAYABLE_HINT", 1);
        return b;
    }

    private static MediaItem cartella(String id, String titolo, int stileFigli, String img) {
        MediaMetadata.Builder md = new MediaMetadata.Builder().setTitle(titolo).setIsBrowsable(true).setIsPlayable(false)
                .setMediaType(MediaMetadata.MEDIA_TYPE_FOLDER_MIXED).setExtras(stile(stileFigli));
        if (img != null && !img.isEmpty()) md.setArtworkUri(Uri.parse(img));
        return new MediaItem.Builder().setMediaId(id).setMediaMetadata(md.build()).build();
    }

    static MediaItem radice() { return cartella(RADICE, "Sintonia", 1, null); }

    private static String nome(JSONObject d, String k, String predefinito) { JSONObject t = d.optJSONObject("t"); return t != null ? t.optString(k, predefinito) : predefinito; }

    static List<MediaItem> figli(Context c, String id) {
        JSONObject d = dati(c);
        List<MediaItem> l = new ArrayList<>();
        if (RADICE.equals(id)) {
            if (pieno(d, "recenti") || pieno(d, "evidenza")) l.add(cartella("recenti", nome(d, "home", nome(d, "recenti", "In ascolto")), 2, null));
            l.add(cartella("podcast", nome(d, "podcast", "Podcast"), 1, null));
            if (pieno(d, "libri")) l.add(cartella("libri", nome(d, "libri", "Audiolibri"), 2, null));
            if (pieno(d, "musica")) l.add(cartella("musica", nome(d, "musica", "Musica"), 2, null));
            else if (pieno(d, "radio")) l.add(cartella("radio", nome(d, "radio", "Radio"), 2, null));
        } else if ("recenti".equals(id)) {
            JSONArray v = d.optJSONArray("evidenza"), a = d.optJSONArray("recenti");
            java.util.Set<String> messe = new java.util.HashSet<>();
            for (int i = 0; v != null && i < v.length() && messe.size() < 12; i++) {
                String e = v.optString(i);
                MediaItem m = finita(c, d, e) ? null : puntata(c, d, e);
                if (m != null && messe.add(e)) l.add(gruppo(m, nome(d, "nuove", "Puntate nuove")));
            }
            for (int i = 0; a != null && i < a.length(); i++) {
                if (messe.contains(a.optString(i))) continue;
                MediaItem m = voce(c, a.optString(i));
                if (m != null) l.add(messe.isEmpty() ? m : gruppo(m, nome(d, "recenti", "In ascolto")));
            }
        } else if ("musica".equals(id)) {
            if (pieno(d, "radio")) l.add(cartella("radio", nome(d, "radio", "Radio"), 2, null));
            JSONArray a = d.optJSONArray("musica");
            for (int i = 0; a != null && i < a.length(); i++) { JSONObject m = a.optJSONObject(i); if (m != null) l.add(musica(m)); }
        } else if ("novita".equals(id)) { // prima i podcast con la notifica, poi gli altri
            JSONArray a = d.optJSONArray(id);
            java.util.Set<String> con = insieme(d.optJSONArray("avvisate"));
            List<MediaItem> altre = new ArrayList<>();
            for (int i = 0; a != null && i < a.length(); i++) {
                String e = a.optString(i);
                MediaItem m = finita(c, d, e) ? null : puntata(c, d, e);
                if (m == null) continue;
                if (con.contains(e)) l.add(gruppo(m, nome(d, "conNotifica", "Podcast con notifica"))); else altre.add(m);
            }
            boolean divise = !l.isEmpty();
            for (MediaItem m : altre) l.add(divise ? gruppo(m, nome(d, "altre", "Altre")) : m);
        } else if ("coda".equals(id) || "scaricate".equals(id) || "preferite".equals(id)) {
            JSONArray a = d.optJSONArray(id);
            for (int i = 0; a != null && i < a.length(); i++) {
                if ("preferite".equals(id) && finita(c, d, a.optString(i))) continue; MediaItem m = puntata(c, d, a.optString(i)); if (m != null) l.add(m); }
        } else if ("podcast".equals(id)) {
            if (pieno(d, "coda")) l.add(cartella("coda", nome(d, "coda", "Coda"), 1, null));
            if (pieno(d, "preferiti")) l.add(cartella("preferite", nome(d, "preferite", "Preferiti"), 1, null));
            l.add(cartella("novita", nome(d, "novita", "Novità"), 1, null));
            if (pieno(d, "scaricate")) l.add(cartella("scaricate", nome(d, "scaricate", "Scaricate"), 1, null));
            JSONArray a = d.optJSONArray("podcast");
            for (int i = 0; a != null && i < a.length(); i++) { JSONObject p = a.optJSONObject(i); if (p != null) l.add(conNuove(cartella("p:" + p.optString("id"), p.optString("t"), 1, p.optString("img")), d, p.optInt("n"))); }
        } else if (id.startsWith("p:")) {
            JSONArray a = d.optJSONArray("podcast");
            for (int i = 0; a != null && i < a.length(); i++) {
                JSONObject p = a.optJSONObject(i);
                if (p == null || !id.equals("p:" + p.optString("id"))) continue;
                JSONArray e = p.optJSONArray("ep");
                for (int k = 0; e != null && k < e.length(); k++) { MediaItem m = puntata(c, d, e.optString(k)); if (m != null) l.add(m); }
            }
        } else if ("radio".equals(id)) {
            JSONArray a = d.optJSONArray("radio");
            for (int i = 0; a != null && i < a.length(); i++) { JSONObject r = a.optJSONObject(i); if (r != null) l.add(radio(r)); }
        } else if ("libri".equals(id)) {
            JSONArray a = d.optJSONArray("libri");
            for (int i = 0; a != null && i < a.length(); i++) { JSONObject b = a.optJSONObject(i); if (b != null) l.add(libro(b)); }
        }
        return l;
    }

    /** Sotto il nome del podcast: quante puntate nuove ha. */
    private static MediaItem conNuove(MediaItem m, JSONObject d, int n) {
        if (n <= 0) return m;
        return m.buildUpon().setMediaMetadata(m.mediaMetadata.buildUpon().setArtist(nome(d, "nuove", "Puntate nuove") + ": " + n).build()).build();
    }

    private static boolean pieno(JSONObject d, String k) { JSONArray a = d.optJSONArray(k); return a != null && a.length() > 0; }

    /** Una lista di musica recente (album, playlist…): si suona tutta, dal brano in cui si era. */
    private static MediaItem musica(JSONObject m) {
        MediaMetadata.Builder md = new MediaMetadata.Builder().setTitle(m.optString("t")).setArtist(m.optString("a"))
                .setIsBrowsable(false).setIsPlayable(true).setMediaType(MediaMetadata.MEDIA_TYPE_PLAYLIST);
        String img = m.optString("img", "");
        if (!img.isEmpty()) md.setArtworkUri(Uri.parse(img));
        return new MediaItem.Builder().setMediaId(m.optString("id")).setMediaMetadata(md.build()).build();
    }

    /** Brani di una lista di musica scelta in auto: [elenco, indice, posizione in ms]. */
    static Object[] braniMusica(Context c, String id) {
        JSONArray a = dati(c).optJSONArray("musica");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject m = a.optJSONObject(i);
            if (m == null || !id.equals(m.optString("id"))) continue;
            List<MediaItem> l = new ArrayList<>();
            JSONArray b = m.optJSONArray("brani");
            for (int k = 0; b != null && k < b.length(); k++) { JSONObject x = b.optJSONObject(k); if (x != null) l.add(PlaybackService.voceMusica(x)); }
            if (l.isEmpty()) return null;
            return new Object[]{ l, Math.max(0, Math.min(m.optInt("i", 0), l.size() - 1)), (long) (m.optDouble("pos", 0) * 1000) };
        }
        return null;
    }

    private static MediaItem puntata(Context c, JSONObject d, String eid) {
        JSONObject ep = d.optJSONObject("ep"), e = ep != null ? ep.optJSONObject(eid) : null;
        if (e == null) return null;
        String url = e.optString("url", "");
        MediaMetadata.Builder md = new MediaMetadata.Builder().setTitle(e.optString("t")).setArtist(e.optString("p"))
                .setIsBrowsable(false).setIsPlayable(true).setMediaType(MediaMetadata.MEDIA_TYPE_PODCAST_EPISODE);
        String img = e.optString("img", "");
        if (!img.isEmpty()) md.setArtworkUri(Uri.parse(img));
        // segno di Auto: puntata mai iniziata, iniziata (con la barra) o finita
        long pos = posizione(c, eid), dur = (long) (e.optDouble("dur", 0) * 1000);
        boolean fin = finita(c, d, eid);
        Bundle b = new Bundle();
        b.putInt("android.media.extra.PLAYBACK_STATUS", fin ? 2 : pos > 15000 ? 1 : 0);
        if (!fin && pos > 15000 && dur > 0) b.putDouble("androidx.media.MediaItem.Extras.COMPLETION_PERCENTAGE", Math.min(1, pos / (double) dur));
        md.setExtras(b);
        return new MediaItem.Builder().setMediaId(eid).setUri(url.startsWith("/") ? Uri.fromFile(new File(url)) : Uri.parse(url)).setMediaMetadata(md.build()).build();
    }

    private static MediaItem radio(JSONObject r) {
        MediaItem m = PlaybackService.voceRadio(r.optString("id"), r.optString("url"), r.optString("t"), r.optString("img"), r.optBoolean("hls"));
        return m.buildUpon().setMediaMetadata(m.mediaMetadata.buildUpon().setIsBrowsable(false).setIsPlayable(true).build()).build();
    }

    private static MediaItem libro(JSONObject b) {
        MediaMetadata.Builder md = new MediaMetadata.Builder().setTitle(b.optString("t")).setArtist(b.optString("a"))
                .setIsBrowsable(false).setIsPlayable(true).setMediaType(MediaMetadata.MEDIA_TYPE_AUDIO_BOOK);
        String img = b.optString("img", "");
        if (!img.isEmpty()) md.setArtworkUri(Uri.parse(img));
        return new MediaItem.Builder().setMediaId("libro:" + b.optString("id")).setMediaMetadata(md.build()).build();
    }

    /** Elemento sfogliabile o suonabile con questo id (per onGetItem). */
    static MediaItem voce(Context c, String id) {
        if (RADICE.equals(id)) return radice();
        JSONObject d = dati(c);
        if (id.startsWith("e")) return puntata(c, d, id);
        for (String k : new String[]{ "radio", "libri", "musica" }) {
            JSONArray a = d.optJSONArray(k);
            for (int i = 0; a != null && i < a.length(); i++) {
                JSONObject x = a.optJSONObject(i);
                if (x == null) continue;
                if ("radio".equals(k) && id.equals(x.optString("id"))) return radio(x);
                if ("libri".equals(k) && id.equals("libro:" + x.optString("id"))) return libro(x);
                if ("musica".equals(k) && id.equals(x.optString("id"))) return musica(x);
            }
        }
        return null;
    }

    /** Radio preferite, per avanti e indietro durante l'ascolto in auto. */
    static List<MediaItem> radioPreferite(Context c) {
        List<MediaItem> l = new ArrayList<>();
        JSONArray a = dati(c).optJSONArray("radio");
        for (int i = 0; a != null && i < a.length(); i++) { JSONObject r = a.optJSONObject(i); if (r != null) l.add(radio(r)); }
        return l;
    }

    /** Un libro scelto in auto: i suoi file, dal capitolo e dal punto in cui si era (posizione del servizio, se più recente). */
    static Object[] fileLibro(Context c, String bid) {
        JSONArray a = dati(c).optJSONArray("libri");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject b = a.optJSONObject(i);
            if (b == null || !bid.equals(b.optString("id"))) continue;
            List<MediaItem> l = new ArrayList<>();
            JSONArray f = b.optJSONArray("file");
            for (int k = 0; f != null && k < f.length(); k++) {
                JSONObject x = f.optJSONObject(k);
                try { x.put("id", bid + ":" + k); x.put("titolo", x.optString("t")); } catch (Exception ignorata) { }
                l.add(PlaybackService.voceLibro(x, b.optString("t"), b.optString("a"), b.optString("img")));
            }
            PlaybackService.absLibro(c, bid, b.optJSONObject("abs"));
            int indice = b.optInt("i", 0); long pos = (long) (b.optDouble("pos", 0) * 1000);
            String[] p = c.getSharedPreferences(PlaybackService.POSIZIONI, 0).getString(bid, "").split("\\|");
            if (p.length > 3) { try { pos = Long.parseLong(p[0]); indice = Integer.parseInt(p[3]); } catch (Exception ignorata) { } }
            return new Object[]{ l, Math.max(0, Math.min(indice, l.size() - 1)), pos };
        }
        return null;
    }

    /** Puntata da far partire dopo "fin" quando l'app non c'è: catena della coda, poi la scelta della riproduzione
     *  intelligente fatta dall'app, poi le Novità; "gia" = già suonate in questa sessione. null = fermarsi. */
    static String seguente(Context c, String fin, java.util.Set<String> gia) {
        JSONObject d = dati(c);
        String modo = d.optString("modo", "");
        if (!"intelligente".equals(modo) && !"podcast".equals(modo)) return null;
        JSONObject dopo = d.optJSONObject("dopo");
        String s = dopo != null ? dopo.optString(fin, "") : "";
        if (ok(d, s, fin, gia)) return s;
        s = d.optString("primaCoda", "");
        if (ok(d, s, fin, gia)) return s;
        if (!"intelligente".equals(modo)) return null;
        s = d.optString("poi", "");
        if (ok(d, s, fin, gia)) return s;
        JSONArray nov = d.optJSONArray("novita");
        for (int i = 0; nov != null && i < nov.length(); i++) if (ok(d, nov.optString(i), fin, gia)) return nov.optString(i);
        return null;
    }

    private static boolean ok(JSONObject d, String id, String fin, java.util.Set<String> gia) {
        if (id == null || id.isEmpty() || id.equals(fin) || gia.contains(id)) return false;
        JSONObject ep = d.optJSONObject("ep"), e = ep != null ? ep.optJSONObject(id) : null;
        if (e == null) return false;
        double dur = e.optDouble("dur", 0), pos = e.optDouble("pos", 0);
        return !(dur > 0 && pos > dur - 30); // già sentita fino in fondo
    }

    /** Durata della puntata scritta dall'app (dal feed o dall'ultimo ascolto), in ms; 0 se non si sa. */
    static long durata(Context c, String eid) {
        JSONObject ep = dati(c).optJSONObject("ep"), e = ep != null ? ep.optJSONObject(eid) : null;
        return e != null ? (long) (e.optDouble("dur", 0) * 1000) : 0;
    }

    /** Punto da cui riprendere una puntata: posizione salvata dal servizio, altrimenti quella dell'app. */
    static long posizione(Context c, String eid) {
        String[] p = c.getSharedPreferences(PlaybackService.POSIZIONI, 0).getString(eid, "").split("\\|");
        if (p.length > 1) { try { return Long.parseLong(p[0]); } catch (Exception ignorata) { } }
        JSONObject ep = dati(c).optJSONObject("ep"), e = ep != null ? ep.optJSONObject(eid) : null;
        return e != null ? (long) (e.optDouble("pos", 0) * 1000) : 0;
    }
}
