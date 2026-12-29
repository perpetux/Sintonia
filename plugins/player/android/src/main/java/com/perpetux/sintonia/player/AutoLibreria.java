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
 * e si trasforma un id scelto in auto in qualcosa da suonare. Auto mostra al massimo 4 schede:
 *  Home = "Continua ad ascoltare" di tutte le sezioni (puntate, libri, musica, radio) in ordine di ultimo ascolto, contando
 *  anche quello che si è ascoltato ad app chiusa; Podcast = puntate nuove, poi gli elenchi (Coda, Preferiti, Novità, Scaricate)
 *  e i podcast; Audiolibri = continua, seguiti, titoli simili, preferiti, aggiunti; Radio e musica (o solo una delle due).
 * In più: recenti: [id], quando: {id: ms dell'ultimo ascolto}, radioRec: come radio (recenti non preferite),
 * libriSez: [{k, t, ids: [bid]}], nei libri `dopo` = seguito nella serie, nei podcast u = feed e ult = data dell'ultima puntata,
 * copie: {indirizzo: file sul telefono}, cop = copertina solo sul telefono (libri, musica),
 * musica: [{id: "mus:…", t, a, img, brani: [{id, url, titolo, artista, album, img}], i, pos}].
 * Notifiche: avvisati: [pid] con il campanello, avvisate: [eid] le loro nuove da ascoltare, preferiti/preferite: lo stesso per i
 * podcast preferiti, evidenza: [eid] nuove di entrambi (in cima alla Home), noti: {eid: 1} puntate recenti che l'app
 * conosce. Quelle trovate ad app chiusa da ControlloWorker o da AutoFeed (tutti i podcast, collegando l'auto) stanno in files/avvisi-nuove.json e si uniscono qui finché l'app
 * non le conosce: chi riceve la notifica e sale in auto trova la puntata anche senza aver aperto l'app.
 * auto.json = { t: {coda, novita, scaricate, podcast, radio, libri} (nomi nella lingua dell'app),
 *               ep: {eid: {t, p, img, url, pos, dur}}, coda: [eid], novita: [eid], scaricate: [eid],
 *               podcast: [{id, t, img, ep: [eid]}], radio: [{id, t, url, img, hls}], libri: [{id, t, a, img, file: [{url, t}], i, pos}] }
 */
final class AutoLibreria {
    private AutoLibreria() { }

    static final String RADICE = "radice";
    static final String[] CARTELLE = { RADICE, "recenti", "coda", "novita", "preferite", "scaricate", "podcast", "radio", "libri", "musica" };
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

    /** Aggiunge le puntate appena notificate (le più recenti davanti, al massimo 200) e aggiorna l'auto collegata. */
    static synchronized void aggiungiAvvisate(Context c, List<JSONObject> nuove) throws Exception {
        List<JSONObject> l = new ArrayList<>(nuove);
        java.util.Set<String> ids = new java.util.HashSet<>();
        for (JSONObject e : nuove) ids.add(e.optString("id"));
        for (JSONObject e : leggiAvvisate(c)) if (ids.add(e.optString("id"))) l.add(e);
        l.sort((a, b) -> Long.compare(b.optLong("data"), a.optLong("data")));
        JSONArray a = new JSONArray();
        for (int i = 0; i < l.size() && i < 200; i++) a.put(l.get(i));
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
        List<String> nuove = new ArrayList<>(), conAvviso = new ArrayList<>(), inVista = new ArrayList<>(), delPref = new ArrayList<>();
        java.util.Map<String, List<String>> perPod = new java.util.LinkedHashMap<>();
        JSONArray pod = d.optJSONArray("podcast");
        for (JSONObject e : extra) {
            String id = e.optString("id"), pid = e.optString("pid");
            if (noti.has(id) || ep.has(id) || pid.isEmpty()) continue;
            boolean seguito = false;
            for (int i = 0; pod != null && i < pod.length(); i++) {
                JSONObject p = pod.optJSONObject(i);
                if (p == null || !pid.equals(p.optString("id"))) continue;
                if (!e.optString("img").startsWith("http")) e.put("img", p.optString("img"));
                p.put("n", p.optInt("n") + 1);
                if (p.has("v")) e.put("v", p.optDouble("v")); // velocità e voce chiara del podcast
                if (p.has("c")) e.put("c", p.optInt("c"));
                seguito = true;
            }
            if (!seguito) continue; // podcast non più seguito
            ep.put(id, e);
            nuove.add(id);
            if (!perPod.containsKey(pid)) perPod.put(pid, new ArrayList<>());
            perPod.get(pid).add(id);
            if (con.contains(pid)) conAvviso.add(id);
            if (pref.contains(pid)) delPref.add(id);
            if (con.contains(pid) || pref.contains(pid)) inVista.add(id);
        }
        for (int i = 0; pod != null && i < pod.length(); i++) { // dalla più recente, come in avvisi-nuove.json
            JSONObject p = pod.optJSONObject(i);
            List<String> sue = p != null ? perPod.get(p.optString("id")) : null;
            if (sue != null) p.put("ep", davanti(sue, p.optJSONArray("ep")));
        }
        if (nuove.isEmpty()) return;
        d.put("avvisate", davanti(conAvviso, d.optJSONArray("avvisate")));
        d.put("evidenza", davanti(inVista, d.optJSONArray("evidenza")));
        d.put("preferite", davanti(delPref, d.optJSONArray("preferite")));
        d.put("novita", davanti(nuove, d.optJSONArray("novita")));
    }

    private static java.util.Set<String> insieme(JSONArray a) {
        java.util.Set<String> s = new java.util.HashSet<>();
        for (int i = 0; a != null && i < a.length(); i++) s.add(a.optString(i));
        return s;
    }

    /** L'auto (o chi sfoglia) rilegge gli elenchi. */
    static void cambiata() { // più cambiamenti vicini (i feed letti alla connessione) = un avviso solo
        principale.removeCallbacks(avvisa);
        principale.postDelayed(avvisa, 600);
    }
    private static final android.os.Handler principale = new android.os.Handler(android.os.Looper.getMainLooper()); // la sessione si usa da qui
    private static final Runnable avvisa = () -> {
            if (PlaybackService.session instanceof androidx.media3.session.MediaLibraryService.MediaLibrarySession)
                for (String k : CARTELLE)
                    ((androidx.media3.session.MediaLibraryService.MediaLibrarySession) PlaybackService.session).notifyChildrenChanged(k, Integer.MAX_VALUE, null);
    };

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

    // come Auto mostra le voci: elenco (titoli lunghi), griglia di copertine
    static final int ELENCO = 1, GRIGLIA = 2;

    static Bundle stile(int figli) {
        Bundle b = new Bundle();
        b.putBoolean("android.media.browse.CONTENT_STYLE_SUPPORTED", true);
        b.putInt("android.media.browse.CONTENT_STYLE_BROWSABLE_HINT", figli);
        b.putInt("android.media.browse.CONTENT_STYLE_PLAYABLE_HINT", figli);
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
        for (MediaItem m : voci(c, d, id)) l.add(perAuto(c, d, m));
        return l;
    }

    private static List<MediaItem> voci(Context c, JSONObject d, String id) {
        List<MediaItem> l = new ArrayList<>();
        if (RADICE.equals(id)) {
            if (!recenti(c, d).isEmpty()) l.add(scheda(d, "recenti"));
            l.add(scheda(d, "podcast"));
            if (pieno(d, "libri")) l.add(scheda(d, "libri"));
            if (pieno(d, "musica")) l.add(scheda(d, "musica"));
            else if (pieno(d, "radio") || pieno(d, "radioRec")) l.add(scheda(d, "radio"));
        } else if ("recenti".equals(id)) {
            l.addAll(recenti(c, d));
        } else if ("musica".equals(id)) { // Radio e musica: le radio (al massimo 12, poi l'elenco intero), poi le liste recenti
            List<MediaItem> r = radio(d, true);
            for (int i = 0; i < r.size() && i < 12; i++) l.add(gruppo(r.get(i), nome(d, "radio", "Radio")));
            if (r.size() > 12) l.add(gruppo(riga(cartella("radio", nome(d, "tutteRadio", "Tutte le radio"), GRIGLIA, null)), nome(d, "radio", "Radio")));
            JSONArray a = d.optJSONArray("musica");
            for (int i = 0; a != null && i < a.length(); i++) {
                JSONObject m = a.optJSONObject(i);
                if (m != null) l.add(r.isEmpty() ? musica(m) : gruppo(musica(m), nome(d, "musica", "Musica")));
            }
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
            // puntate nuove: prima quelle con la notifica o dei preferiti, poi le altre
            java.util.Set<String> messe = new java.util.HashSet<>();
            for (String k : new String[]{ "evidenza", "novita" }) {
                JSONArray n = d.optJSONArray(k);
                for (int i = 0; n != null && i < n.length() && messe.size() < ("evidenza".equals(k) ? 10 : 15); i++) {
                    String e = n.optString(i);
                    MediaItem m = messe.contains(e) || finita(c, d, e) ? null : puntata(c, d, e);
                    if (m != null) { messe.add(e); l.add(gruppo(m, nome(d, "nuove", "Puntate nuove"))); }
                }
            }
            String el = nome(d, "elenchi", "Elenchi");
            if (pieno(d, "coda")) l.add(gruppo(riga(scheda(d, "coda")), el));
            if (pieno(d, "preferiti")) l.add(gruppo(riga(scheda(d, "preferite")), el));
            l.add(gruppo(riga(scheda(d, "novita")), el));
            if (pieno(d, "scaricate")) l.add(gruppo(riga(scheda(d, "scaricate")), el));
            JSONArray a = d.optJSONArray("podcast");
            for (int i = 0; a != null && i < a.length(); i++) { JSONObject p = a.optJSONObject(i); if (p != null) l.add(gruppo(conNuove(cartella("p:" + p.optString("id"), p.optString("t"), ELENCO, p.optString("img")), d, p.optInt("n")), nome(d, "podcast", "Podcast"))); }
        } else if (id.startsWith("p:")) {
            JSONArray a = d.optJSONArray("podcast");
            for (int i = 0; a != null && i < a.length(); i++) {
                JSONObject p = a.optJSONObject(i);
                if (p == null || !id.equals("p:" + p.optString("id"))) continue;
                JSONArray e = p.optJSONArray("ep");
                for (int k = 0; e != null && k < e.length(); k++) { MediaItem m = puntata(c, d, e.optString(k)); if (m != null) l.add(m); }
            }
        } else if ("radio".equals(id)) {
            l.addAll(radio(d, false));
        } else if ("libri".equals(id)) {
            l.addAll(libri(c, d));
        }
        return l;
    }

    /** Le cartelle fisse, con il loro nome nella lingua dell'app. */
    private static MediaItem scheda(JSONObject d, String id) {
        switch (id) {
            case "recenti": return cartella(id, nome(d, "home", "Home"), GRIGLIA, null);
            case "podcast": return cartella(id, nome(d, id, "Podcast"), GRIGLIA, null);
            case "libri": return cartella(id, nome(d, id, "Audiolibri"), GRIGLIA, null);
            case "radio": return cartella(id, nome(d, id, "Radio"), GRIGLIA, null);
            case "musica": return cartella(id, pieno(d, "radio") || pieno(d, "radioRec") ? nome(d, "radioMusica", "Radio e musica") : nome(d, id, "Musica"), GRIGLIA, null);
            case "coda": return cartella(id, nome(d, id, "Coda"), ELENCO, null);
            case "preferite": return cartella(id, nome(d, id, "Preferiti"), ELENCO, null);
            case "novita": return cartella(id, nome(d, id, "Novità"), ELENCO, null);
            case "scaricate": return cartella(id, nome(d, id, "Scaricate"), ELENCO, null);
            default: return null;
        }
    }

    private static MediaItem conImmagine(MediaItem m, Uri u) { return m.buildUpon().setMediaMetadata(m.mediaMetadata.buildUpon().setArtworkUri(u).build()).build(); }

    /** Dentro una griglia di copertine: riga con il solo titolo, per gli elenchi che non hanno una copertina. */
    private static MediaItem riga(MediaItem m) {
        Bundle b = m.mediaMetadata.extras != null ? new Bundle(m.mediaMetadata.extras) : new Bundle();
        b.putInt("android.media.browse.CONTENT_STYLE_SINGLE_ITEM_HINT", ELENCO);
        return m.buildUpon().setMediaMetadata(m.mediaMetadata.buildUpon().setExtras(b).build()).build();
    }

    /** Auto prende solo immagini servite dal telefono: le copertine passano da CopertineAuto. */
    private static MediaItem perAuto(Context c, JSONObject d, MediaItem m) {
        Uri u = m.mediaMetadata.artworkUri;
        if (u == null) return m;
        String fonte = u.toString();
        JSONObject cp = d.optJSONObject("copie"); // copertine già salvate sul telefono, per indirizzo
        String copia = cp != null ? cp.optString(fonte) : "";
        if (!copia.isEmpty() && new File(copia.replaceFirst("^file://", "")).exists()) fonte = copia;
        return conImmagine(m, CopertineAuto.per(c, fonte));
    }

    // ---------- Home: continua ad ascoltare ----------
    /** Radio e musica ascoltate per ultime dal servizio: "r…" -> ms, "musica" -> "brano|posizione ms|ms", "lista" -> "mus:…" scelta in auto. */
    static final String ULTIMI = "sintonia-ultimi";

    /** Ora dell'ultimo ascolto di una voce: la più recente fra quella scritta dall'app e quella del servizio. */
    private static long quando(Context c, JSONObject d, String id) {
        JSONObject q = d.optJSONObject("quando");
        long t = q != null ? q.optLong(id) : 0;
        if (id.startsWith("mus:")) return id.equals(listaOra(c, d)) ? Math.max(t, ultimaMusica(c, 2)) : t;
        if (id.startsWith("r")) return Math.max(t, c.getSharedPreferences(ULTIMI, 0).getLong(id, 0));
        String[] p = c.getSharedPreferences(PlaybackService.POSIZIONI, 0).getString(id.startsWith("libro:") ? id.substring(6) : id, "").split("\\|");
        if (p.length > 1) { try { t = Math.max(t, Long.parseLong(p[1])); } catch (NumberFormatException ignorata) { } }
        return t;
    }

    private static long ultimaMusica(Context c, int campo) {
        String[] p = c.getSharedPreferences(ULTIMI, 0).getString("musica", "").split("\\|");
        try { return p.length > 2 ? Long.parseLong(p[campo]) : 0; } catch (NumberFormatException e) { return 0; }
    }

    private static int indiceBrano(JSONObject lista, String brano) {
        JSONArray b = lista.optJSONArray("brani");
        for (int k = 0; b != null && k < b.length(); k++) { JSONObject x = b.optJSONObject(k); if (x != null && brano.equals(x.optString("id"))) return k; }
        return -1;
    }

    /** La lista di musica a cui appartiene l'ultimo brano suonato dal servizio ("" = nessuna): quella scelta in auto, se lo contiene. */
    private static String listaOra(Context c, JSONObject d) {
        android.content.SharedPreferences sp = c.getSharedPreferences(ULTIMI, 0);
        String brano = sp.getString("musica", "").split("\\|")[0], scelta = sp.getString("lista", ""), prima = "";
        if (brano.isEmpty()) return "";
        JSONArray a = d.optJSONArray("musica");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject m = a.optJSONObject(i);
            if (m == null || indiceBrano(m, brano) < 0) continue;
            if (scelta.equals(m.optString("id"))) return scelta;
            if (prima.isEmpty()) prima = m.optString("id");
        }
        return prima;
    }

    /** Puntate, libri, musica e radio ascoltati di recente, mescolati dall'ultimo; un massimo per tipo, così nessuna sezione sparisce. */
    private static List<MediaItem> recenti(Context c, JSONObject d) {
        java.util.LinkedHashSet<String> ids = new java.util.LinkedHashSet<>();
        JSONArray a = d.optJSONArray("recenti");
        for (int i = 0; a != null && i < a.length(); i++) ids.add(a.optString(i));
        for (String k : c.getSharedPreferences(PlaybackService.POSIZIONI, 0).getAll().keySet()) ids.add(k.startsWith("b") ? "libro:" + k : k); // ascoltati ad app chiusa
        for (String k : c.getSharedPreferences(ULTIMI, 0).getAll().keySet()) if (k.startsWith("r")) ids.add(k);
        final java.util.Map<String, Long> q = new java.util.HashMap<>();
        for (String id : ids) q.put(id, quando(c, d, id));
        List<String> ord = new ArrayList<>(ids);
        ord.sort((x, y) -> Long.compare(q.get(y), q.get(x))); // a parità resta l'ordine dell'app
        List<MediaItem> l = new ArrayList<>();
        int ep = 0, li = 0, mu = 0, ra = 0;
        for (String id : ord) {
            if (id.startsWith("e") ? ep >= 8 || finita(c, d, id) : id.startsWith("libro:") ? li >= 5 || libroFinito(c, d, id.substring(6)) : id.startsWith("mus:") ? mu >= 4 : ra >= 4) continue;
            MediaItem m = voce(c, id);
            if (m == null) continue;
            if (id.startsWith("e")) ep++; else if (id.startsWith("libro:")) li++; else if (id.startsWith("mus:")) mu++;
            else { ra++; m = m.buildUpon().setMediaMetadata(m.mediaMetadata.buildUpon().setArtist(nome(d, "radio", "Radio")).build()).build(); }
            l.add(gruppo(m, nome(d, "continua", "Continua ad ascoltare")));
        }
        return l;
    }

    // ---------- radio ----------
    /** Preferite, poi quelle ascoltate di recente; `insieme` = senza divisione in gruppi. */
    private static List<MediaItem> radio(JSONObject d, boolean insieme) {
        List<MediaItem> l = new ArrayList<>();
        boolean divise = !insieme && pieno(d, "radio") && pieno(d, "radioRec");
        for (String k : new String[]{ "radio", "radioRec" }) {
            JSONArray a = d.optJSONArray(k);
            for (int i = 0; a != null && i < a.length(); i++) {
                JSONObject r = a.optJSONObject(i);
                if (r != null) l.add(divise ? gruppo(radio(r), "radio".equals(k) ? nome(d, "preferite", "Preferiti") : nome(d, "recentiRadio", "Ascoltate di recente")) : radio(r));
            }
        }
        return l;
    }

    // ---------- audiolibri ----------
    private static JSONObject datiLibro(JSONObject d, String bid) {
        JSONArray a = d.optJSONArray("libri");
        for (int i = 0; a != null && i < a.length(); i++) { JSONObject b = a.optJSONObject(i); if (b != null && bid.equals(b.optString("id"))) return b; }
        return null;
    }

    /** Finito ad app chiusa: fermo negli ultimi 15 s dell'ultimo file (stessa regola di posizioneLibro in libri.js). */
    private static boolean libroFinito(Context c, JSONObject d, String bid) {
        JSONObject b = datiLibro(d, bid);
        JSONArray f = b != null ? b.optJSONArray("file") : null;
        String[] p = c.getSharedPreferences(PlaybackService.POSIZIONI, 0).getString(bid, "").split("\\|");
        if (f == null || p.length < 4) return false;
        try { long pos = Long.parseLong(p[0]), dur = Long.parseLong(p[2]); return Integer.parseInt(p[3]) >= f.length() - 1 && dur > 120000 && pos >= dur - 15000; }
        catch (NumberFormatException e) { return false; }
    }

    /** Continua ad ascoltare (dall'ultimo), Continua la serie, Titoli simili, Preferiti, Aggiunti: ogni libro una volta sola. */
    private static List<MediaItem> libri(Context c, JSONObject d) {
        List<MediaItem> l = new ArrayList<>();
        JSONArray sez = d.optJSONArray("libriSez");
        java.util.Set<String> messi = new java.util.HashSet<>();
        List<String> seguiti = new ArrayList<>(); // di quelli finiti in auto
        for (int s = 0; sez != null && s < sez.length(); s++) {
            JSONObject z = sez.optJSONObject(s);
            if (z == null) continue;
            String k = z.optString("k");
            java.util.LinkedHashSet<String> ids = new java.util.LinkedHashSet<>();
            JSONArray a = z.optJSONArray("ids");
            if ("serie".equals(k)) ids.addAll(seguiti);
            for (int i = 0; a != null && i < a.length(); i++) ids.add(a.optString(i));
            List<String> ord = new ArrayList<>(ids);
            if ("continua".equals(k)) {
                for (String x : c.getSharedPreferences(PlaybackService.POSIZIONI, 0).getAll().keySet()) if (x.startsWith("b") && !ids.contains(x)) ord.add(x); // iniziati in auto
                ord.sort((x, y) -> Long.compare(quando(c, d, "libro:" + y), quando(c, d, "libro:" + x)));
            }
            for (String bid : ord) {
                JSONObject b = datiLibro(d, bid);
                if (b == null || messi.contains(bid)) continue;
                if (libroFinito(c, d, bid)) { String dopo = b.optString("dopo", ""); if (!dopo.isEmpty()) seguiti.add(dopo); messi.add(bid); continue; }
                messi.add(bid);
                l.add(gruppo(libro(c, b), z.optString("t")));
            }
        }
        return l;
    }

    /** Sotto il nome del podcast: quante puntate nuove ha. */
    private static MediaItem conNuove(MediaItem m, JSONObject d, int n) {
        if (n <= 0) return m;
        return m.buildUpon().setMediaMetadata(m.mediaMetadata.buildUpon().setArtist(nome(d, "nuove", "Puntate nuove") + ": " + n).build()).build();
    }

    private static boolean pieno(JSONObject d, String k) { JSONArray a = d.optJSONArray(k); return a != null && a.length() > 0; }

    /** Copertina dall'indirizzo o, se non c'è, dal file sul telefono. */
    private static String immagine(JSONObject o) {
        String img = o.optString("img", ""), cop = o.optString("cop", "");
        return img.isEmpty() && cop.startsWith("/") ? Uri.fromFile(new File(cop)).toString() : img.isEmpty() ? cop : img;
    }

    /** Una lista di musica recente (album, playlist…): si suona tutta, dal brano in cui si era. */
    private static MediaItem musica(JSONObject m) {
        MediaMetadata.Builder md = new MediaMetadata.Builder().setTitle(m.optString("t")).setArtist(m.optString("a"))
                .setIsBrowsable(false).setIsPlayable(true).setMediaType(MediaMetadata.MEDIA_TYPE_PLAYLIST);
        String img = immagine(m);
        if (!img.isEmpty()) md.setArtworkUri(Uri.parse(img));
        return new MediaItem.Builder().setMediaId(m.optString("id")).setMediaMetadata(md.build()).build();
    }

    /** Brani di una lista di musica scelta in auto: [elenco, indice, posizione in ms]. */
    static Object[] braniMusica(Context c, String id) {
        JSONArray a = dati(c).optJSONArray("musica");
        String listaPrima = listaOra(c, dati(c));
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject m = a.optJSONObject(i);
            if (m == null || !id.equals(m.optString("id"))) continue;
            List<MediaItem> l = new ArrayList<>();
            JSONArray b = m.optJSONArray("brani");
            for (int k = 0; b != null && k < b.length(); k++) { JSONObject x = b.optJSONObject(k); if (x != null) l.add(PlaybackService.voceMusica(x)); }
            if (l.isEmpty()) return null;
            c.getSharedPreferences(ULTIMI, 0).edit().putString("lista", id).apply();
            JSONObject q = dati(c).optJSONObject("quando"); // riascoltata ad app chiusa: dal brano in cui la si era lasciata
            String brano = c.getSharedPreferences(ULTIMI, 0).getString("musica", "").split("\\|")[0];
            int i0 = brano.isEmpty() ? -1 : indiceBrano(m, brano);
            if (i0 >= 0 && i0 < l.size() && id.equals(listaPrima) && ultimaMusica(c, 2) > (q != null ? q.optLong(id) : 0)) return new Object[]{ l, i0, ultimaMusica(c, 1) };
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

    private static MediaItem libro(Context c, JSONObject b) {
        MediaMetadata.Builder md = new MediaMetadata.Builder().setTitle(b.optString("t")).setArtist(b.optString("a"))
                .setIsBrowsable(false).setIsPlayable(true).setMediaType(MediaMetadata.MEDIA_TYPE_AUDIO_BOOK);
        double perc = b.optDouble("perc", 0); // barra dell'avanzamento, come per le puntate
        if (perc > 0 && perc < 100) {
            Bundle x = new Bundle();
            x.putInt("android.media.extra.PLAYBACK_STATUS", 1);
            x.putDouble("androidx.media.MediaItem.Extras.COMPLETION_PERCENTAGE", perc / 100);
            md.setExtras(x);
        }
        String img = immagine(b);
        if (!img.isEmpty()) md.setArtworkUri(Uri.parse(img));
        return new MediaItem.Builder().setMediaId("libro:" + b.optString("id")).setMediaMetadata(md.build()).build();
    }

    /** Elemento sfogliabile o suonabile con questo id (per onGetItem). */
    static MediaItem voce(Context c, String id) {
        if (RADICE.equals(id)) return radice();
        JSONObject d = dati(c);
        if (id.startsWith("e")) return puntata(c, d, id);
        MediaItem sch = scheda(d, id); // cartelle comprese: senza, Media3 rifiuta l'iscrizione e l'auto non riceve gli aggiornamenti
        if (sch != null) return sch;
        if (id.startsWith("p:")) {
            JSONArray a = d.optJSONArray("podcast");
            for (int i = 0; a != null && i < a.length(); i++) { JSONObject p = a.optJSONObject(i); if (p != null && id.equals("p:" + p.optString("id"))) return cartella(id, p.optString("t"), ELENCO, p.optString("img")); }
            return null;
        }
        for (String k : new String[]{ "radio", "radioRec", "libri", "musica" }) {
            JSONArray a = d.optJSONArray(k);
            for (int i = 0; a != null && i < a.length(); i++) {
                JSONObject x = a.optJSONObject(i);
                if (x == null) continue;
                if (k.startsWith("radio") && id.equals(x.optString("id"))) return radio(x);
                if ("libri".equals(k) && id.equals("libro:" + x.optString("id"))) return libro(c, x);
                if ("musica".equals(k) && id.equals(x.optString("id"))) return musica(x);
            }
        }
        return null;
    }

    /** Radio preferite, per avanti e indietro durante l'ascolto in auto. */
    static List<MediaItem> radioPreferite(Context c, MediaItem scelta) {
        List<MediaItem> l = new ArrayList<>();
        JSONArray a = dati(c).optJSONArray("radio");
        for (int i = 0; a != null && i < a.length(); i++) { JSONObject r = a.optJSONObject(i); if (r != null) l.add(radio(r)); }
        for (MediaItem m : l) if (m.mediaId.equals(scelta.mediaId)) return l;
        l.add(0, scelta); // una recente non preferita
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
    /** Velocità, silenzi, voce più forte, voce più chiara e volume uniforme di una puntata ("e…") o di un libro ("libro:…"); la radio suona com'è. */
    static float[] suono(Context c, String id) {
        float[] s = { 1f, 0, 0, 0, 0 };
        JSONObject d = dati(c), g = d.optJSONObject("suono"), x = null;
        if (id.startsWith("libro:")) {
            JSONArray a = d.optJSONArray("libri");
            for (int i = 0; a != null && i < a.length(); i++) { JSONObject b = a.optJSONObject(i); if (b != null && id.equals("libro:" + b.optString("id"))) x = b; }
            if (x != null) s[1] = x.optInt("z");
        } else if (id.startsWith("e")) {
            JSONObject ep = d.optJSONObject("ep");
            x = ep != null ? ep.optJSONObject(id) : null;
            if (g != null) s[1] = g.optInt("z");
        } else return s;
        if (x != null) { s[0] = Math.max(.25f, Math.min(4f, (float) x.optDouble("v", 1))); s[3] = x.optInt("c"); }
        if (g != null) { s[2] = g.optInt("f"); s[4] = g.optInt("u"); }
        return s;
    }
    static long posizione(Context c, String eid) {
        String[] p = c.getSharedPreferences(PlaybackService.POSIZIONI, 0).getString(eid, "").split("\\|");
        if (p.length > 1) { try { return Long.parseLong(p[0]); } catch (Exception ignorata) { } }
        JSONObject ep = dati(c).optJSONObject("ep"), e = ep != null ? ep.optJSONObject(eid) : null;
        return e != null ? (long) (e.optDouble("pos", 0) * 1000) : 0;
    }
}
