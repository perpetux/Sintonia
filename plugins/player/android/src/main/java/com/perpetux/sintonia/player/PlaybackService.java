package com.perpetux.sintonia.player;

import android.content.Context;

import android.app.PendingIntent;
import android.content.Intent;
import android.media.audiofx.LoudnessEnhancer;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;

import androidx.annotation.NonNull;
import androidx.annotation.OptIn;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.ForwardingPlayer;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.Metadata;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.Tracks;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DataSource;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.ResolvingDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.drm.DrmSessionManagerProvider;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.exoplayer.source.MediaSource;
import androidx.media3.exoplayer.upstream.LoadErrorHandlingPolicy;
import androidx.media3.extractor.DefaultExtractorsFactory;
import androidx.media3.extractor.mp3.Mp3Extractor;
import androidx.media3.extractor.metadata.icy.IcyInfo;
import androidx.media3.extractor.metadata.id3.ChapterFrame;
import androidx.media3.extractor.metadata.id3.Id3Frame;
import androidx.media3.extractor.metadata.id3.TextInformationFrame;
import androidx.media3.session.DefaultMediaNotificationProvider;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;
import androidx.media3.session.MediaLibraryService;
import androidx.media3.session.LibraryResult;
import com.google.common.collect.ImmutableList;
import com.google.common.util.concurrent.Futures;
import com.google.common.util.concurrent.ListenableFuture;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;

import java.io.File;
import java.util.ArrayList;
import java.util.List;

/**
 * Servizio di riproduzione: tiene vivo l'audio in background e fornisce notifica, schermata di blocco,
 * tasti delle cuffie e Bluetooth. I comandi "precedente/successivo" diventano salti indietro/avanti,
 * come si usa nelle app per podcast.
 */
@OptIn(markerClass = UnstableApi.class)
public class PlaybackService extends MediaLibraryService {

    static ExoPlayer player;
    static MediaSession session;

    // ---------- voce più forte ----------
    private static final int GUADAGNO_MB = 900; // 9 dB
    private static LoudnessEnhancer effetto;
    private static boolean voce;

    static void voceForte(boolean on) { voce = on; applicaVoce(); }

    private static void applicaVoce() {
        try {
            if (effetto != null) { effetto.release(); effetto = null; }
            int s = player != null ? player.getAudioSessionId() : 0;
            if (!voce || s == 0) return;
            effetto = new LoudnessEnhancer(s);
            effetto.setTargetGain(GUADAGNO_MB);
            effetto.setEnabled(true);
        } catch (RuntimeException e) {
            effetto = null; // telefono senza questo effetto
        }
    }

    // ---------- voce più chiara e volume uniforme (DynamicsProcessing, Android 9+) ----------
    // chiara: taglio dei bassi rumorosi, presenza della voce (2-5 kHz), compressione leggera
    // uniforme: compressore con recupero del volume + limitatore, per podcast registrati a volumi diversi
    static boolean chiara, uniforme;
    private static android.media.audiofx.DynamicsProcessing dinamica;

    static void elaborazione(boolean ch, boolean un) { chiara = ch; uniforme = un; applicaDinamica(); }

    private static void applicaDinamica() {
        try {
            if (dinamica != null) { dinamica.release(); dinamica = null; }
            int s = player != null ? player.getAudioSessionId() : 0;
            if ((!chiara && !uniforme) || s == 0 || android.os.Build.VERSION.SDK_INT < 28) return;
            android.media.audiofx.DynamicsProcessing.Config c = new android.media.audiofx.DynamicsProcessing.Config.Builder(
                    android.media.audiofx.DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION, 2,
                    chiara, 4, true, 1, false, 0, true).build();
            if (chiara) {
                android.media.audiofx.DynamicsProcessing.Eq eq = new android.media.audiofx.DynamicsProcessing.Eq(true, true, 4);
                float[][] bande = { { 120, -8f }, { 1500, 0f }, { 5000, 4f }, { 20000, 1f } };
                for (int i = 0; i < 4; i++) { eq.getBand(i).setCutoffFrequency(bande[i][0]); eq.getBand(i).setGain(bande[i][1]); eq.getBand(i).setEnabled(true); }
                c.setPreEqAllChannelsTo(eq);
            }
            android.media.audiofx.DynamicsProcessing.Mbc mbc = new android.media.audiofx.DynamicsProcessing.Mbc(true, true, 1);
            android.media.audiofx.DynamicsProcessing.MbcBand b = mbc.getBand(0);
            b.setEnabled(true); b.setCutoffFrequency(20000); b.setAttackTime(10); b.setReleaseTime(200);
            b.setRatio(uniforme ? 4f : 2f); b.setThreshold(uniforme ? -28f : -20f); b.setKneeWidth(6);
            b.setNoiseGateThreshold(-90); b.setExpanderRatio(1); b.setPreGain(0); b.setPostGain(uniforme ? 9f : 3f);
            c.setMbcAllChannelsTo(mbc);
            c.setLimiterAllChannelsTo(new android.media.audiofx.DynamicsProcessing.Limiter(true, true, 0, 1, 60, 10, -2, 0));
            dinamica = new android.media.audiofx.DynamicsProcessing(0, s, c);
            dinamica.setEnabled(true);
        } catch (RuntimeException e) {
            dinamica = null; // telefono senza questo effetto
        }
    }

    // ---------- widget del mini lettore ----------
    private final Player.Listener ascoltaWidget = new Player.Listener() {
        @Override public void onEvents(@NonNull Player p, @NonNull Player.Events ev) {
            if (ev.containsAny(Player.EVENT_MEDIA_METADATA_CHANGED, Player.EVENT_IS_PLAYING_CHANGED, Player.EVENT_PLAY_WHEN_READY_CHANGED,
                    Player.EVENT_MEDIA_ITEM_TRANSITION, Player.EVENT_PLAYBACK_STATE_CHANGED)) aggiornaWidget();
        }
    };

    private void aggiornaWidget() {
        if (player == null) return;
        try {
            MediaMetadata md = player.getMediaMetadata();
            String tit = md.title != null ? md.title.toString() : "", sotto = md.artist != null ? md.artist.toString() : md.albumTitle != null ? md.albumTitle.toString() : "";
            if (eRadio(player.getCurrentMediaItem()) && !brano.isEmpty()) sotto = brano;
            String img = md.artworkUri != null ? md.artworkUri.toString() : "";
            if (img.startsWith("file:")) img = md.artworkUri.getPath();
            int st = player.getPlaybackState();
            WidgetLettore.aggiorna(this, tit, sotto, img, player.getPlayWhenReady() && st != Player.STATE_IDLE && st != Player.STATE_ENDED);
        } catch (Exception ignorata) { }
    }

    private final Player.Listener ascoltaVoce = new Player.Listener() {
        @Override public void onMediaItemTransition(MediaItem m, int motivo) {
            if (m != null) Equalizzatore.perTipo(PlaybackService.this, eMusica(m) ? "musica" : eRadio(m) ? "radio" : "parlato");
        }
        @Override public void onAudioSessionIdChanged(int id) { applicaVoce(); applicaDinamica(); }
    };

    /** Capitoli ID3 (CHAP) del file in riproduzione. */
    static JSArray capitoli() {
        JSArray l = new JSArray();
        if (player == null) return l;
        for (Tracks.Group g : player.getCurrentTracks().getGroups()) {
            for (int i = 0; i < g.length; i++) {
                Metadata md = g.getTrackFormat(i).metadata;
                if (md == null) continue;
                for (int k = 0; k < md.length(); k++) {
                    if (!(md.get(k) instanceof ChapterFrame)) continue;
                    ChapterFrame f = (ChapterFrame) md.get(k);
                    String nome = "";
                    for (int j = 0; j < f.getSubFrameCount(); j++) {
                        Id3Frame sf = f.getSubFrame(j);
                        if (sf instanceof TextInformationFrame && "TIT2".equals(sf.id) && !((TextInformationFrame) sf).values.isEmpty())
                            nome = ((TextInformationFrame) sf).values.get(0);
                    }
                    JSObject o = new JSObject();
                    o.put("inizio", f.startTimeMs / 1000.0);
                    o.put("nome", nome);
                    l.put(o);
                }
            }
        }
        return l;
    }

    // ---------- Audiobookshelf: il token d'accesso dura un'ora, quindi non sta negli indirizzi audio ----------
    // L'app lo aggiorna (absToken); ogni richiesta verso quel server riceve l'intestazione Authorization del momento.
    static final String ABS = "sintonia-abs";
    static String absHost(Context c) { return c.getSharedPreferences(ABS, 0).getString("host", ""); }
    static String absToken(Context c) { return c.getSharedPreferences(ABS, 0).getString("token", ""); }
    /** Libro di Audiobookshelf: elemento, sessione d'ascolto, inizio di ogni file nel libro, durata (li scrive l'app). */
    static void absLibro(Context c, String bid, org.json.JSONObject info) {
        if (info == null || bid == null || bid.isEmpty() || info.optString("item").isEmpty()) return;
        c.getSharedPreferences(ABS, 0).edit().putString("libro:" + bid, info.toString()).apply();
    }
    static boolean perAbs(Context c, Uri u) {
        String h = absHost(c);
        return u != null && !h.isEmpty() && h.equalsIgnoreCase(u.getHost() + (u.getPort() > 0 ? ":" + u.getPort() : ""));
    }

    // ---------- audiolibri: un libro è un elenco di file, id "<idLibro>:<indice>" ----------
    static boolean eLibro(MediaItem m) { return m != null && m.mediaId.startsWith("b") && m.mediaId.contains(":"); }

    static MediaItem voceLibro(org.json.JSONObject o, String libro, String autore, String img) {
        MediaMetadata.Builder md = new MediaMetadata.Builder()
                .setTitle(o.optString("titolo", libro))
                .setArtist(autore)
                .setAlbumTitle(libro)
                .setMediaType(MediaMetadata.MEDIA_TYPE_AUDIO_BOOK_CHAPTER);
        if (img != null && !img.isEmpty()) md.setArtworkUri(img.startsWith("/") ? Uri.fromFile(new File(img)) : Uri.parse(img));
        String url = o.optString("url", "");
        Uri u = url.startsWith("/") ? Uri.fromFile(new File(url)) : Uri.parse(url);
        return new MediaItem.Builder().setMediaId(o.optString("id", url)).setUri(u).setMediaMetadata(md.build()).build();
    }

    // ---------- musica sul telefono ----------
    static boolean eMusica(MediaItem m) { return m != null && m.mediaId.startsWith("m"); }

    /** Brano della musica: "url" è un indirizzo content:// di MediaStore, "img" la copertina salvata dall'app. */
    static MediaItem voceMusica(org.json.JSONObject o) {
        MediaMetadata.Builder md = new MediaMetadata.Builder()
                .setTitle(o.optString("titolo", ""))
                .setArtist(o.optString("artista", ""))
                .setAlbumTitle(o.optString("album", ""))
                .setMediaType(MediaMetadata.MEDIA_TYPE_MUSIC);
        String img = o.optString("img", "");
        if (!img.isEmpty()) md.setArtworkUri(img.startsWith("/") ? Uri.fromFile(new File(img)) : Uri.parse(img));
        String url = o.optString("url", "");
        Uri u = url.startsWith("/") ? Uri.fromFile(new File(url)) : Uri.parse(url);
        return new MediaItem.Builder().setMediaId(o.optString("id", url)).setUri(u).setMediaMetadata(md.build()).build();
    }

    private static Boolean attrMusica = null;
    /** Musica o parlato: Android regola di conseguenza il volume delle notifiche e degli altri suoni. */
    static void attributi(boolean musica) {
        if (player == null || (attrMusica != null && attrMusica == musica)) return;
        attrMusica = musica;
        player.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(C.USAGE_MEDIA)
                .setContentType(musica ? C.AUDIO_CONTENT_TYPE_MUSIC : C.AUDIO_CONTENT_TYPE_SPEECH)
                .build(), true);
    }

    // ---------- opzioni della musica (modello Auxio) ----------
    static boolean riavvolgi = true, pausaRipeti = false, cuffie = false;
    static String rg = "no"; // normalizzazione del volume (ReplayGain): no | brano | album
    static float preamp = 0f;
    private static float guadagnoRg = 0f; // dB del brano in ascolto

    /** ReplayGain dai tag (ID3 TXXX, commenti Vorbis): si legge dal testo delle voci, valido per tutti i formati. */
    static void leggiRg() {
        guadagnoRg = 0f;
        if (player == null || "no".equals(rg) || !eMusica(player.getCurrentMediaItem())) return;
        Float brano = null, album = null;
        java.util.regex.Pattern pt = java.util.regex.Pattern.compile("REPLAYGAIN_(TRACK|ALBUM)_GAIN[\\s:=]+(?:values=\\[)?\\s*([-+]?\\d+(?:[.,]\\d+)?)", java.util.regex.Pattern.CASE_INSENSITIVE);
        for (Tracks.Group g : player.getCurrentTracks().getGroups()) {
            for (int i = 0; i < g.length; i++) {
                Metadata md = g.getTrackFormat(i).metadata;
                if (md == null) continue;
                for (int k = 0; k < md.length(); k++) {
                    java.util.regex.Matcher m = pt.matcher(String.valueOf(md.get(k)));
                    if (!m.find()) continue;
                    float v;
                    try { v = Float.parseFloat(m.group(2).replace(',', '.')); } catch (NumberFormatException e) { continue; }
                    if ("TRACK".equalsIgnoreCase(m.group(1))) brano = v; else album = v;
                }
            }
        }
        Float g = "album".equals(rg) ? (album != null ? album : brano) : (brano != null ? brano : album);
        if (g != null) guadagnoRg = g + preamp;
    }

    /** Solo attenuazione (un guadagno positivo distorcerebbe): volume del lettore = 10^(dB/20). */
    static void applicaRg() {
        if (player == null) return;
        boolean mus = eMusica(player.getCurrentMediaItem());
        float dB = mus && !"no".equals(rg) ? Math.min(0f, guadagnoRg) : 0f;
        player.setVolume((float) Math.pow(10, dB / 20.0));
    }

    private final Player.Listener ascoltaMusica = new Player.Listener() {
        @Override public void onTracksChanged(@NonNull Tracks t) { leggiRg(); applicaRg(); }
        @Override public void onMediaItemTransition(MediaItem m, int motivo) {
            if (motivo == Player.MEDIA_ITEM_TRANSITION_REASON_REPEAT && pausaRipeti && player != null && eMusica(m)) player.pause();
        }
    };

    /** Avvio con le cuffie: quando si collegano cuffie (a filo, USB, Bluetooth) e c'è qualcosa in pausa, riparte. */
    private android.media.AudioDeviceCallback richiamoCuffie;
    private long cuffieDa;
    private static boolean sonoCuffie(android.media.AudioDeviceInfo d) {
        int t = d.getType();
        return t == android.media.AudioDeviceInfo.TYPE_WIRED_HEADSET || t == android.media.AudioDeviceInfo.TYPE_WIRED_HEADPHONES
                || t == android.media.AudioDeviceInfo.TYPE_BLUETOOTH_A2DP || t == android.media.AudioDeviceInfo.TYPE_USB_HEADSET
                || (android.os.Build.VERSION.SDK_INT >= 31 && t == android.media.AudioDeviceInfo.TYPE_BLE_HEADSET);
    }
    private void ascoltaCuffie() {
        android.media.AudioManager am = (android.media.AudioManager) getSystemService(AUDIO_SERVICE);
        if (am == null) return;
        cuffieDa = System.currentTimeMillis();
        richiamoCuffie = new android.media.AudioDeviceCallback() {
            @Override public void onAudioDevicesRemoved(android.media.AudioDeviceInfo[] l) {
                for (android.media.AudioDeviceInfo d : l) if (d.isSink()) reg("uscita audio scollegata: " + tipoAudio(d) + " " + d.getProductName() + dove());
            }
            @Override public void onAudioDevicesAdded(android.media.AudioDeviceInfo[] l) {
                if (System.currentTimeMillis() - cuffieDa < 2000) return; // all'avvio arrivano quelle già collegate
                for (android.media.AudioDeviceInfo d : l) if (d.isSink()) reg("uscita audio collegata: " + tipoAudio(d) + " " + d.getProductName());
                if (!cuffie || player == null || player.isPlaying() || player.getMediaItemCount() == 0) return;
                for (android.media.AudioDeviceInfo d : l) if (sonoCuffie(d)) { main.postDelayed(() -> { if (player != null && !player.isPlaying()) { player.prepare(); player.play(); } }, 800); return; }
            }
        };
        am.registerAudioDeviceCallback(richiamoCuffie, main);
    }

    // ---------- radio ----------
    static List<MediaItem> radio = new ArrayList<>(); // preferite, per avanti e indietro
    static String brano = "";
    static boolean riprovo;
    private final Handler main = new Handler(Looper.getMainLooper());
    private static final int[] ATTESE = {2, 4, 8, 15, 30};
    private int tentativi;
    private long daQuando;
    private String tit = "", art = ""; // metadati ID3 (HLS)

    static boolean eRadio(MediaItem m) { return m != null && m.mediaId.startsWith("r"); }

    static MediaItem voceRadio(String id, String url, String titolo, String img, boolean hls) {
        MediaMetadata.Builder md = new MediaMetadata.Builder().setTitle(titolo).setStation(titolo)
                .setMediaType(MediaMetadata.MEDIA_TYPE_RADIO_STATION);
        if (img != null && !img.isEmpty()) md.setArtworkUri(Uri.parse(img));
        MediaItem.Builder b = new MediaItem.Builder().setMediaId(id).setUri(url).setMediaMetadata(md.build());
        if (hls) b.setMimeType(MimeTypes.APPLICATION_M3U8);
        return b.build();
    }

    /** Brano precedente: con "riavvolgi" prima torna all'inizio del brano (dopo 3 s), come fa Media3. */
    private static void precedente(ExoPlayer p) {
        if (riavvolgi) { p.seekToPrevious(); return; }
        if (p.hasPreviousMediaItem()) p.seekToPreviousMediaItem(); else p.seekTo(0);
    }

    /** Passa alla preferita successiva o precedente. */
    private static void cambia(ExoPlayer p, int verso) {
        MediaItem ora = p.getCurrentMediaItem();
        int n = radio.size();
        if (ora == null || n < 2) return;
        int i = -1;
        for (int k = 0; k < n; k++) if (radio.get(k).mediaId.equals(ora.mediaId)) i = k;
        p.setMediaItem(radio.get(i < 0 ? 0 : (i + verso + n) % n));
        p.prepare();
        p.play();
    }

    /** Dopo una pausa (o un errore) la radio riparte dalla diretta, non da quello che era rimasto in memoria. */
    private static void inDiretta(ExoPlayer p) {
        if (!eRadio(p.getCurrentMediaItem())) return;
        int st = p.getPlaybackState();
        if (p.getPlayWhenReady() && st != Player.STATE_IDLE && st != Player.STATE_ENDED) return;
        p.stop();
        p.seekToDefaultPosition();
        p.prepare();
    }

    private void nuovoBrano(String t) {
        if (player == null || t == null || t.trim().equals(brano)) return;
        MediaItem m = player.getCurrentMediaItem();
        if (!eRadio(m)) return;
        brano = t.trim();
        // nella notifica: il brano come titolo, la radio sotto
        CharSequence nome = m.mediaMetadata.station;
        player.replaceMediaItem(player.getCurrentMediaItemIndex(), m.buildUpon().setMediaMetadata(m.mediaMetadata.buildUpon()
                .setTitle(brano.isEmpty() ? nome : brano).setArtist(brano.isEmpty() ? null : nome).build()).build());
    }

    /** Se lo stream cade si riprova da soli, con attese crescenti. */
    private void riprova() {
        riprovo = false;
        if (player == null || !player.getPlayWhenReady()) return;
        if (daQuando > 0 && System.currentTimeMillis() - daQuando > 30000) tentativi = 0;
        daQuando = 0;
        if (tentativi >= ATTESE.length) { tentativi = 0; player.pause(); return; }
        riprovo = true;
        MediaItem m = player.getCurrentMediaItem();
        String id = m != null ? m.mediaId : "";
        main.postDelayed(() -> {
            if (player == null || !player.getPlayWhenReady()) return;
            MediaItem ora = player.getCurrentMediaItem();
            int st = player.getPlaybackState();
            if (ora == null || !ora.mediaId.equals(id) || (st != Player.STATE_IDLE && st != Player.STATE_ENDED)) return;
            player.seekToDefaultPosition();
            player.prepare();
        }, ATTESE[tentativi++] * 1000L);
    }

    // ---------- rete caduta durante una puntata o un libro in streaming ----------
    // Finito quello che era in memoria, il lettore va in errore: si riprova dallo stesso punto con attese crescenti e
    // appena il telefono torna in rete, per 9 minuti (dopo 10 Android toglie il servizio dal primo piano). Poi pausa.
    private static final int[] ATTESE_RETE = {2, 5, 10, 20, 30};
    private static final long LIMITE_RETE = 9 * 60_000;
    private int tentRete;
    private long reteDa, reteSuona; // da quando si aspetta; da quando ha ripreso a suonare
    private android.os.PowerManager.WakeLock veglia;
    private android.net.ConnectivityManager.NetworkCallback richiamoRete;
    private final Runnable provaRete = this::provaRete;

    /** Puntata o libro che arriva dalla rete, fermato da un errore di rete (non da un file mancante o illeggibile). */
    private static boolean erroreRete(PlaybackException e) {
        MediaItem m = player != null ? player.getCurrentMediaItem() : null;
        if (m == null || m.localConfiguration == null || !player.getPlayWhenReady()) return false;
        if (!m.mediaId.startsWith("e") && !eLibro(m)) return false;
        String sch = m.localConfiguration.uri.getScheme();
        if (sch == null || sch.equals("file") || sch.equals("content")) return false;
        switch (e.errorCode) {
            case PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED:
            case PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT:
            case PlaybackException.ERROR_CODE_IO_UNSPECIFIED:
            case PlaybackException.ERROR_CODE_TIMEOUT:
                return true;
            case PlaybackException.ERROR_CODE_IO_BAD_HTTP_STATUS: // server in difficoltà, non indirizzo sbagliato
                for (Throwable t = e.getCause(); t != null; t = t.getCause())
                    if (t instanceof androidx.media3.datasource.HttpDataSource.InvalidResponseCodeException)
                        return ((androidx.media3.datasource.HttpDataSource.InvalidResponseCodeException) t).responseCode >= 500;
                return false;
            default: return false;
        }
    }

    private void aspettaRete() {
        long ora = System.currentTimeMillis();
        if (reteDa == 0 || reteSuona > 0 && ora - reteSuona > 10_000) { reteDa = ora; tentRete = 0; } // caduta nuova
        reteSuona = 0;
        if (ora - reteDa >= LIMITE_RETE) { reg("rete non tornata: pausa" + dove()); fermaRete(); player.pause(); return; }
        if (tentRete == 0) reg("rete caduta: riprovo" + dove());
        riprovo = true;
        try {
            if (veglia == null) {
                veglia = ((android.os.PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(android.os.PowerManager.PARTIAL_WAKE_LOCK, "sintonia:rete");
                veglia.setReferenceCounted(false);
            }
            veglia.acquire(LIMITE_RETE + 60_000);
        } catch (Exception ignorata) { }
        if (richiamoRete == null) {
            android.net.ConnectivityManager.NetworkCallback r = new android.net.ConnectivityManager.NetworkCallback() {
                private final long nato = System.currentTimeMillis();
                @Override public void onAvailable(@NonNull android.net.Network n) {
                    if (System.currentTimeMillis() - nato < 1000) return; // alla registrazione arriva la rete che c'è già
                    main.post(() -> { if (!riprovo || richiamoRete == null) return; tentRete = 0; main.removeCallbacks(provaRete); main.postDelayed(provaRete, 800); });
                }
            };
            try { ((android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).registerDefaultNetworkCallback(r); richiamoRete = r; } catch (Exception ignorata) { }
        }
        main.removeCallbacks(provaRete);
        main.postDelayed(provaRete, ATTESE_RETE[Math.min(tentRete++, ATTESE_RETE.length - 1)] * 1000L);
    }
    private void provaRete() {
        if (player == null || !riprovo || !player.getPlayWhenReady() || player.getPlaybackState() != Player.STATE_IDLE) return;
        player.prepare(); // riparte dalla posizione in cui si era fermato
    }
    /** L'audio è ripartito: basta aspettare, ma se ricade entro 10 s vale come la stessa caduta. */
    private void reteTornata() {
        if (reteDa == 0) return;
        if (reteSuona == 0) { reteSuona = System.currentTimeMillis(); reg("rete tornata: riprende" + dove()); }
        lasciaRete();
    }
    private void fermaRete() {
        if (reteDa > 0) riprovo = false;
        reteDa = 0; reteSuona = 0; tentRete = 0;
        lasciaRete();
    }
    private void lasciaRete() {
        main.removeCallbacks(provaRete);
        if (richiamoRete != null) {
            try { ((android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).unregisterNetworkCallback(richiamoRete); } catch (Exception ignorata) { }
            richiamoRete = null;
        }
        try { if (veglia != null && veglia.isHeld()) veglia.release(); } catch (Exception ignorata) { }
    }

    /** Quello che parte senza passare dall'app (Android Auto, puntata seguente): niente ripetizione o casuale rimasti
     *  dalla musica, e velocità, silenzi e voce che l'app usa per quella puntata o quel libro. */
    private void suonoDi(String id) {
        if (player == null) return;
        player.setRepeatMode(Player.REPEAT_MODE_OFF);
        player.setShuffleModeEnabled(false);
        float[] s = AutoLibreria.suono(this, id); // velocità, silenzi, voce forte, voce chiara, volume uniforme
        player.setPlaybackSpeed(s[0]);
        player.setSkipSilenceEnabled(s[1] > 0);
        voceForte(s[2] > 0);
        elaborazione(s[3] > 0, s[4] > 0);
    }

    private final Player.Listener ascoltaRadio = new Player.Listener() {
        @Override public void onIsPlayingChanged(boolean si) {
            if (si) { riprovo = false; if (daQuando == 0) daQuando = System.currentTimeMillis(); reteTornata(); }
        }
        @Override public void onPlayWhenReadyChanged(boolean vuole, int motivo) { Ascolto.vuole = vuole; if (!vuole) fermaRete(); }
        @Override public void onMediaItemTransition(MediaItem m, int motivo) {
            brano = ""; tit = ""; art = ""; riprovo = false; tentativi = 0; daQuando = 0;
            fermaRete();
        }
        @Override public void onPlaybackStateChanged(int st) {
            if (st == Player.STATE_ENDED && player != null && eRadio(player.getCurrentMediaItem())) riprova();
            // puntata finita: di solito l'app sceglie la seguente; se entro 4 s non l'ha fatto (app chiusa, Android Auto,
            // WebView fermata dal sistema) la sceglie il servizio da auto.json
            if (st == Player.STATE_ENDED && player != null && fineAnticipata()) return;
            if (st == Player.STATE_ENDED && player != null && player.getCurrentMediaItem() != null) Ascolto.via(PlaybackService.this, player.getCurrentMediaItem().mediaId);
            if (st == Player.STATE_ENDED && player != null) {
                MediaItem m = player.getCurrentMediaItem();
                if (m != null && m.mediaId.startsWith("e") && !player.getPauseAtEndOfMediaItems()) { // con il timer "a fine puntata" ci si ferma
                    String fin = m.mediaId; main.postDelayed(() -> continuaDopo(fin), 4000);
                }
            }
        }
        @Override public void onPlayerError(@NonNull PlaybackException e) {
            riprovo = false;
            if (player != null && eRadio(player.getCurrentMediaItem())) riprova();
            else if (erroreRete(e)) aspettaRete();
        }
        @Override public void onMetadata(@NonNull Metadata md) {
            boolean id3 = false;
            for (int i = 0; i < md.length(); i++) {
                Metadata.Entry en = md.get(i);
                if (en instanceof IcyInfo && ((IcyInfo) en).title != null) nuovoBrano(((IcyInfo) en).title);
                else if (en instanceof TextInformationFrame) {
                    TextInformationFrame f = (TextInformationFrame) en;
                    String v = f.values.isEmpty() ? "" : f.values.get(0);
                    if ("TIT2".equals(f.id)) { tit = v; id3 = true; }
                    else if ("TPE1".equals(f.id)) { art = v; id3 = true; }
                }
            }
            if (id3) nuovoBrano(art.isEmpty() ? tit : tit.isEmpty() ? art : art + " - " + tit);
        }
    };

    // ---------- registro del lettore: ultimi eventi, per capire dopo cosa è successo (Altro → Registro del lettore) ----------
    static final String REGISTRO = "registro-lettore.txt";
    private static final java.util.ArrayDeque<String> righeReg = new java.util.ArrayDeque<>();
    private static File fileReg;
    static synchronized void reg(String testo) {
        if (fileReg == null) return;
        String ora = new java.text.SimpleDateFormat("dd/MM HH:mm:ss", java.util.Locale.ROOT).format(new java.util.Date());
        righeReg.addLast(ora + "  " + testo);
        while (righeReg.size() > 400) righeReg.removeFirst();
        try { ControlloWorker.scriviFile(fileReg, String.join("\n", righeReg)); } catch (Exception ignorata) { }
    }
    static synchronized void apriRegistro(Context c) {
        if (fileReg != null) return;
        fileReg = new File(c.getFilesDir(), REGISTRO);
        try { if (fileReg.exists()) for (String r : ControlloWorker.leggiFile(fileReg).split("\n")) if (!r.isEmpty()) righeReg.addLast(r); } catch (Exception ignorata) { }
    }
    static synchronized String registro() { return String.join("\n", righeReg); }
    private static String dove() {
        if (player == null) return "";
        MediaItem m = player.getCurrentMediaItem();
        long d = player.getDuration();
        return " [" + (m != null ? m.mediaId : "-") + " " + player.getCurrentPosition() / 1000 + "/" + (d > 0 ? d / 1000 : "?") + " s]";
    }
    private static String nomeStato(int st) {
        return st == Player.STATE_IDLE ? "fermo" : st == Player.STATE_BUFFERING ? "caricamento" : st == Player.STATE_READY ? "pronto" : "FINE";
    }
    private static String motivoPlay(int m) {
        switch (m) {
            case Player.PLAY_WHEN_READY_CHANGE_REASON_USER_REQUEST: return "comando";
            case Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_FOCUS_LOSS: return "audio preso da un'altra app";
            case Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_BECOMING_NOISY: return "cuffie o cassa scollegate";
            case Player.PLAY_WHEN_READY_CHANGE_REASON_REMOTE: return "remoto";
            case Player.PLAY_WHEN_READY_CHANGE_REASON_END_OF_MEDIA_ITEM: return "fine dell'elemento";
            default: return "motivo " + m;
        }
    }
    private static String tipoAudio(android.media.AudioDeviceInfo d) {
        switch (d.getType()) {
            case android.media.AudioDeviceInfo.TYPE_BLUETOOTH_A2DP: return "Bluetooth";
            case android.media.AudioDeviceInfo.TYPE_BLUETOOTH_SCO: return "Bluetooth (chiamate)";
            case android.media.AudioDeviceInfo.TYPE_WIRED_HEADSET: case android.media.AudioDeviceInfo.TYPE_WIRED_HEADPHONES: return "cuffie a filo";
            case android.media.AudioDeviceInfo.TYPE_USB_HEADSET: case android.media.AudioDeviceInfo.TYPE_USB_DEVICE: return "USB";
            case android.media.AudioDeviceInfo.TYPE_BUILTIN_SPEAKER: return "altoparlante";
            default: return "tipo " + d.getType();
        }
    }
    private final Player.Listener ascoltaRegistro = new Player.Listener() {
        @Override public void onPlaybackStateChanged(int st) { reg("stato " + nomeStato(st) + dove()); }
        @Override public void onPlayWhenReadyChanged(boolean vuole, int motivo) { reg((vuole ? "play" : "pausa") + " (" + motivoPlay(motivo) + ")" + dove()); }
        @Override public void onMediaItemTransition(MediaItem m, int motivo) { reg("elemento " + (m != null ? m.mediaId : "-") + " (motivo " + motivo + ", " + (sulTelefono(m) ? "scaricato" : Ascolto.completa(PlaybackService.this, m) ? "copia completa" : "in streaming") + ")"); }
        @Override public void onPlayerError(@NonNull PlaybackException e) { reg("errore " + e.getErrorCodeName() + dove()); }
        @Override public void onPositionDiscontinuity(@NonNull Player.PositionInfo a, @NonNull Player.PositionInfo b, int motivo) {
            if (motivo == Player.DISCONTINUITY_REASON_SEEK) reg("salto " + a.positionMs / 1000 + " → " + b.positionMs / 1000 + " s");
        }
    };

    // ---------- fine anticipata: lo stream si chiude prima della fine (rete, server, cambio di uscita audio) ----------
    // Media3 lo prende per la fine della puntata e l'app la segnerebbe come ascoltata. Se mancano più di 90 s alla
    // durata conosciuta si riprende dal punto in cui si era, una volta sola per elemento (le durate stimate a volte sbagliano).
    private String posId = ""; private long posMs = -1, durMs = 0;
    private String riprovaFineId = ""; private long riprovaFineOra = 0;
    /** Elemento appena ripreso dopo una fine anticipata: il plugin non manda "fine" all'app. */
    static volatile String fineFalsa = ""; static volatile long fineFalsaOra = 0;
    private void ricordaPos() {
        if (player == null || player.getPlaybackState() == Player.STATE_ENDED) return;
        MediaItem m = player.getCurrentMediaItem();
        if (m == null) return;
        if (!m.mediaId.equals(posId)) { posId = m.mediaId; durMs = 0; }
        posMs = player.getCurrentPosition();
        long d = player.getDuration();
        if (d > 0) durMs = Math.max(durMs, d);
    }
    private static boolean sulTelefono(MediaItem m) {
        String sc = m != null && m.localConfiguration != null ? m.localConfiguration.uri.getScheme() : null;
        return "file".equals(sc) || "content".equals(sc);
    }
    private boolean fineAnticipata() {
        fineFalsa = ""; // ogni fine si giudica da capo: quella dopo la ripresa, anche se arriva subito, deve raggiungere l'app
        MediaItem m = player != null ? player.getCurrentMediaItem() : null;
        if (m == null || !(m.mediaId.startsWith("e") || eLibro(m)) || !m.mediaId.equals(posId) || posMs < 0) return false;
        if (sulTelefono(m)) return false; // un file sul telefono non si interrompe: se è finito, è finito
        // la durata del feed vale solo se il lettore non ne conosce una: spesso è più lunga di quella vera
        long attesa = durMs;
        if (attesa <= 0 && m.mediaId.startsWith("e")) attesa = AutoLibreria.durata(this, m.mediaId);
        if (attesa <= 0 || posMs >= attesa - 90_000) return false;
        long ora = System.currentTimeMillis();
        if (m.mediaId.equals(riprovaFineId) && ora - riprovaFineOra < 10 * 60_000) { reg("fine anticipata di nuovo: la prendo per buona"); return false; }
        riprovaFineId = m.mediaId; riprovaFineOra = ora;
        fineFalsa = m.mediaId; fineFalsaOra = ora;
        final long da = posMs;
        reg("fine anticipata a " + player.getCurrentPosition() / 1000 + " s su " + attesa / 1000 + " s: riprendo da " + da / 1000 + " s");
        main.post(() -> { if (player != null && player.getPlaybackState() == Player.STATE_ENDED) { player.seekTo(da); if (player.getPlaybackState() == Player.STATE_IDLE) player.prepare(); } });
        return true;
    }

    /** Cuffie o cassa scollegate: pausa (come vuole Android) oppure si continua dall'altoparlante del telefono. */
    static void staccoPausa(Context c, boolean pausa) {
        c.getSharedPreferences("sintonia", 0).edit().putBoolean("staccoPausa", pausa).apply();
        if (player != null) player.setHandleAudioBecomingNoisy(pausa);
    }

    // ---------- posizione delle puntate, salvata dal servizio stesso ----------
    // L'app (WebView) in secondo piano può essere fermata o uccisa dal sistema mentre l'audio continua:
    // qui la posizione si scrive ogni 5 s in ascolto, a ogni pausa o salto e alla chiusura; l'app la rilegge all'avvio.
    static final String POSIZIONI = "sintonia-posizioni";
    /** Puntate finite ad app ferma (id -> ora): l'app le segna come ascoltate quando si riapre. */
    static final String FINITE = "sintonia-finite";
    private final java.util.Set<String> giaInAuto = new java.util.HashSet<>();

    private void continuaDopo(String fin) {
        if (player == null) return;
        MediaItem ora = player.getCurrentMediaItem();
        if (ora == null || !ora.mediaId.equals(fin) || player.getPlaybackState() != Player.STATE_ENDED) return; // l'app ha già scelto
        getSharedPreferences(FINITE, 0).edit().putLong(fin, System.currentTimeMillis()).apply();
        giaInAuto.add(fin);
        String poi = AutoLibreria.seguente(this, fin, giaInAuto);
        if (poi == null) return;
        MediaItem x = AutoLibreria.voce(this, poi);
        if (x == null || x.localConfiguration == null) return;
        giaInAuto.add(poi);
        attributi(false);
        suonoDi(poi);
        player.setMediaItem(x, AutoLibreria.posizione(this, poi));
        player.prepare();
        player.play();
    }

    private void salvaPosizione() {
        if (player == null) return;
        MediaItem m = player.getCurrentMediaItem();
        if (m == null || player.getPlaybackState() == Player.STATE_IDLE) return;
        long d = player.getDuration();
        if (eLibro(m)) { // per libro: posizione nel file, ora, durata del file, indice del file
            String[] p = m.mediaId.split(":", 2);
            getSharedPreferences(POSIZIONI, 0).edit()
                    .putString(p[0], player.getCurrentPosition() + "|" + System.currentTimeMillis() + "|" + (d > 0 ? d : 0) + "|" + p[1])
                    .apply();
            absAvanzamento(p[0], p[1], player.getCurrentPosition());
            return;
        }
        long ora = System.currentTimeMillis(); // radio e musica: solo quando e dove, per "Continua ad ascoltare" in auto
        if (eRadio(m)) { getSharedPreferences(AutoLibreria.ULTIMI, 0).edit().putLong(m.mediaId, ora).apply(); return; }
        if (eMusica(m)) { getSharedPreferences(AutoLibreria.ULTIMI, 0).edit().putString("musica", m.mediaId + "|" + player.getCurrentPosition() + "|" + ora).apply(); return; }
        if (!m.mediaId.startsWith("e")) return;
        Ascolto.usata(this, m.mediaId);
        getSharedPreferences(POSIZIONI, 0).edit()
                .putString(m.mediaId, player.getCurrentPosition() + "|" + System.currentTimeMillis() + "|" + (d > 0 ? d : 0))
                .apply();
    }

    // Audiobookshelf: la posizione va al server anche quando l'app è chiusa (ascolto in auto), ogni 30 s e a ogni pausa.
    // Si usa la sessione aperta dall'app; il tempo d'ascolto lo conta l'app (0 qui, per non contarlo due volte).
    private long absUltimo = 0;
    private void absAvanzamento(String bid, String indice, long posMs) {
        long ora = System.currentTimeMillis();
        if (player.isPlaying() && ora - absUltimo < 30_000) return;
        android.content.SharedPreferences sp = getSharedPreferences(ABS, 0);
        String info = sp.getString("libro:" + bid, ""), base = sp.getString("url", ""), tok = sp.getString("token", "");
        if (info.isEmpty() || base.isEmpty() || tok.isEmpty()) return;
        absUltimo = ora;
        try {
            org.json.JSONObject o = new org.json.JSONObject(info);
            String sess = o.optString("sess", ""); if (sess.isEmpty()) return;
            org.json.JSONArray in = o.optJSONArray("in"); int i = Integer.parseInt(indice);
            double t = (in != null && i < in.length() ? in.optDouble(i, 0) : 0) + posMs / 1000.0, d = o.optDouble("dur", 0);
            final byte[] corpo = new org.json.JSONObject().put("currentTime", t).put("timeListened", 0).put("duration", d).toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
            final String url = base + "/api/session/" + Uri.encode(sess) + "/sync";
            new Thread(() -> {
                java.net.HttpURLConnection c = null;
                try {
                    c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                    c.setConnectTimeout(10_000); c.setReadTimeout(10_000);
                    c.setRequestMethod("POST"); c.setDoOutput(true);
                    c.setRequestProperty("Content-Type", "application/json");
                    c.setRequestProperty("Authorization", "Bearer " + tok);
                    try (java.io.OutputStream os = c.getOutputStream()) { os.write(corpo); }
                    c.getResponseCode();
                } catch (Exception ignorata) { // senza rete o sessione chiusa: lo farà l'app alla prossima apertura
                } finally { if (c != null) c.disconnect(); }
            }).start();
        } catch (Exception ignorata) { }
    }

    // ---------- statistiche d'ascolto: tempo vero e tempo dell'audio, per giorno e contenuto ----------
    static final String STATISTICHE = "sintonia-statistiche";
    private String statId; private long statPos, statOra;

    /** Ogni 5 s di ascolto: "giorno|id" -> "ms audio,ms veri". La differenza è il tempo risparmiato (velocità, silenzi). */
    private void contaAscolto(boolean suona) {
        MediaItem m = player != null ? player.getCurrentMediaItem() : null;
        long ora = android.os.SystemClock.elapsedRealtime(), pos = player != null ? player.getCurrentPosition() : 0;
        if (m != null && suona && m.mediaId.equals(statId) && statOra > 0) {
            long vero = ora - statOra, audio = eRadio(m) ? vero : pos - statPos;
            // salti e cambi fanno numeri strani: si contano solo i tratti plausibili
            if (vero > 0 && vero < 20_000 && audio >= 0 && audio <= vero * 5) aggiungiStat(this, m.mediaId, audio, vero);
        }
        statId = m != null && suona ? m.mediaId : null; statPos = pos; statOra = suona ? ora : 0;
    }

    static synchronized void aggiungiStat(android.content.Context c, String id, long audio, long vero) {
        String giorno = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.ROOT).format(new java.util.Date());
        android.content.SharedPreferences sp = c.getSharedPreferences(STATISTICHE, 0);
        String k = giorno + "|" + id, v = sp.getString(k, "0,0");
        long a = 0, b = 0;
        try { String[] x = v.split(","); a = Long.parseLong(x[0]); b = Long.parseLong(x[1]); } catch (Exception ignorata) { }
        sp.edit().putString(k, (a + audio) + "," + (b + vero)).apply();
    }

    /** Letti dall'app e tolti insieme: il servizio non scrive a metà. */
    static synchronized java.util.Map<String, ?> prendiStat(android.content.Context c) {
        android.content.SharedPreferences sp = c.getSharedPreferences(STATISTICHE, 0);
        java.util.Map<String, ?> tutto = new java.util.HashMap<>(sp.getAll());
        sp.edit().clear().commit();
        return tutto;
    }

    private final Runnable battitoPos = new Runnable() {
        @Override public void run() {
            contaAscolto(true);
            salvaPosizione();
            ricordaPos();
            if (player != null && player.isPlaying()) main.postDelayed(this, 5000);
        }
    };

    private final Player.Listener ascoltaPos = new Player.Listener() {
        @Override public void onIsPlayingChanged(boolean si) {
            // fermandosi si conta l'ultimo tratto e si azzera (la pausa non è ascolto); partendo si prende il punto di partenza
            if (!si) { contaAscolto(true); contaAscolto(false); } else contaAscolto(true);
            main.removeCallbacks(battitoPos);
            if (si) { ricordaPos(); main.postDelayed(battitoPos, 5000); } else { salvaPosizione(); ricordaPos(); }
        }
        @Override public void onPositionDiscontinuity(@NonNull Player.PositionInfo prima, @NonNull Player.PositionInfo dopo, int motivo) {
            if (motivo == Player.DISCONTINUITY_REASON_SEEK || motivo == Player.DISCONTINUITY_REASON_SEEK_ADJUSTMENT) { salvaPosizione(); ricordaPos(); }
        }
    };

    /** File sul telefono: indice dei tempi costruito leggendo il file, quindi posizione esatta anche negli mp3 a bitrate
     *  variabile senza intestazione Xing (con la stima a bitrate costante si sbagliava di minuti).
     *  In streaming resta la stima: l'indice obbligherebbe a scaricare tutto fino al punto di ripresa. */
    private static final class SceltaSorgente implements MediaSource.Factory {
        private final MediaSource.Factory rete, locale;
        private final Context ctx;

        SceltaSorgente(Context c, DataSource.Factory base) {
            ctx = c;
            DataSource.Factory dati = () -> new Ascolto.Dati(ctx, base); // puntate in streaming: dalla copia in cache
            rete = new DefaultMediaSourceFactory(dati, new DefaultExtractorsFactory().setConstantBitrateSeekingEnabled(true));
            locale = new DefaultMediaSourceFactory(dati, new DefaultExtractorsFactory()
                    .setConstantBitrateSeekingEnabled(true)
                    .setMp3ExtractorFlags(Mp3Extractor.FLAG_ENABLE_INDEX_SEEKING));
        }

        @NonNull @Override
        public MediaSource.Factory setDrmSessionManagerProvider(@NonNull DrmSessionManagerProvider p) {
            rete.setDrmSessionManagerProvider(p); locale.setDrmSessionManagerProvider(p); return this;
        }

        @NonNull @Override
        public MediaSource.Factory setLoadErrorHandlingPolicy(@NonNull LoadErrorHandlingPolicy p) {
            rete.setLoadErrorHandlingPolicy(p); locale.setLoadErrorHandlingPolicy(p); return this;
        }

        @NonNull @Override
        public int[] getSupportedTypes() { return rete.getSupportedTypes(); }

        @NonNull @Override
        public MediaSource createMediaSource(@NonNull MediaItem m) {
            Uri u = m.localConfiguration != null ? m.localConfiguration.uri : null;
            String sc = u != null ? u.getScheme() : null;
            boolean sulTelefono = "file".equals(sc) || "content".equals(sc);
            return (sulTelefono || Ascolto.completa(ctx, m) ? locale : rete).createMediaSource(Ascolto.segnato(m));
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        apriRegistro(this);
        reg("servizio avviato");
        Ascolto.vuole = false;
        Ascolto.pulisci(this);
        DefaultMediaNotificationProvider avviso = new DefaultMediaNotificationProvider(this);
        avviso.setSmallIcon(R.drawable.ic_sintonia_notifica);
        setMediaNotificationProvider(avviso);
        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
                .setAllowCrossProtocolRedirects(true)
                .setUserAgent("Sintonia/0.1 (Android)")
                .setConnectTimeoutMs(15000)
                .setReadTimeoutMs(20000);
        final Context ctx = this;
        DefaultDataSource.Factory base = new DefaultDataSource.Factory(this, http);
        // "tg://<chat>/<messaggio>": audio di Telegram letto mentre TDLib lo scarica (TgDati)
        DataSource.Factory conTg = () -> new TgDati.Scelta(base.createDataSource(), new TgDati(ctx));
        ResolvingDataSource.Factory dati = new ResolvingDataSource.Factory(conTg, spec -> {
            if (!perAbs(ctx, spec.uri)) return spec;
            String t = absToken(ctx);
            return t.isEmpty() ? spec : spec.withAdditionalHeaders(java.util.Collections.singletonMap("Authorization", "Bearer " + t));
        });
        // "Togli i silenzi" più prudente dei valori di Media3, che a volte tagliano le consonanti finali:
        // silenzio minimo 350 ms (era 100), il 40% del silenzio resta (era il 20%), soglia del silenzio più bassa
        androidx.media3.exoplayer.DefaultRenderersFactory rendering = new androidx.media3.exoplayer.DefaultRenderersFactory(this) {
            @Override
            protected androidx.media3.exoplayer.audio.AudioSink buildAudioSink(@NonNull Context c, boolean floatOut, boolean parametri) {
                return new androidx.media3.exoplayer.audio.DefaultAudioSink.Builder(c)
                        .setEnableFloatOutput(floatOut)
                        .setEnableAudioTrackPlaybackParams(parametri)
                        .setAudioProcessorChain(new androidx.media3.exoplayer.audio.DefaultAudioSink.DefaultAudioProcessorChain(
                                new androidx.media3.common.audio.AudioProcessor[] { new Equalizzatore() },
                                new androidx.media3.exoplayer.audio.SilenceSkippingAudioProcessor(350_000L, 0.4f, 2_000_000L, 20, (short) 512),
                                new androidx.media3.common.audio.SonicAudioProcessor()))
                        .build();
            }
        };
        player = new ExoPlayer.Builder(this, rendering)
                // molti mp3 dei podcast (megaphone, con pubblicità inserita) non hanno l'intestazione Xing/Info:
                // senza il salto a bitrate costante Media3 li considera non posizionabili e riparte sempre da 0
                .setMediaSourceFactory(new SceltaSorgente(this, dati))
                .setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(C.USAGE_MEDIA)
                        .setContentType(C.AUDIO_CONTENT_TYPE_SPEECH)
                        .build(), true)
                .setHandleAudioBecomingNoisy(getSharedPreferences("sintonia", 0).getBoolean("staccoPausa", true))
                .setSeekBackIncrementMs(getSharedPreferences("sintonia", 0).getInt("indietro", 15) * 1000L)
                .setSeekForwardIncrementMs(getSharedPreferences("sintonia", 0).getInt("avanti", 30) * 1000L)
                .setWakeMode(C.WAKE_MODE_NETWORK)
                .build();

        player.addListener(ascoltaRadio);
        player.addListener(ascoltaVoce);
        player.addListener(ascoltaPos);
        player.addListener(ascoltaMusica);
        player.addListener(ascoltaWidget);
        player.addListener(ascoltaRegistro);
        ascoltaCuffie();
        final ExoPlayer p = player;
        Player conSalti = new ForwardingPlayer(p) {
            // musica: brano precedente/successivo; radio: preferita; puntate: salti indietro/avanti
            @Override public void seekToPrevious() { MediaItem m = p.getCurrentMediaItem(); if (eRadio(m)) cambia(p, -1); else if (eMusica(m)) precedente(p); else p.seekBack(); }
            @Override public void seekToNext() { MediaItem m = p.getCurrentMediaItem(); if (eRadio(m)) cambia(p, 1); else if (eMusica(m)) p.seekToNext(); else p.seekForward(); }
            @Override public void seekToPreviousMediaItem() { MediaItem m = p.getCurrentMediaItem(); if (eRadio(m)) cambia(p, -1); else if (eMusica(m)) p.seekToPreviousMediaItem(); else p.seekBack(); }
            @Override public void seekToNextMediaItem() { MediaItem m = p.getCurrentMediaItem(); if (eRadio(m)) cambia(p, 1); else if (eMusica(m)) p.seekToNextMediaItem(); else p.seekForward(); }
            @Override public void play() { inDiretta(p); super.play(); }
            @Override public void setPlayWhenReady(boolean si) { if (si) inDiretta(p); super.setPlayWhenReady(si); }
            @Override public boolean isCommandAvailable(int c) {
                if (c == COMMAND_SEEK_TO_PREVIOUS || c == COMMAND_SEEK_TO_NEXT
                        || c == COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM || c == COMMAND_SEEK_TO_NEXT_MEDIA_ITEM) return true;
                return super.isCommandAvailable(c);
            }
            @NonNull @Override public Commands getAvailableCommands() {
                return super.getAvailableCommands().buildUpon()
                        .addAll(COMMAND_SEEK_TO_PREVIOUS, COMMAND_SEEK_TO_NEXT,
                                COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM, COMMAND_SEEK_TO_NEXT_MEDIA_ITEM)
                        .build();
            }
        };

        Intent apri = getPackageManager().getLaunchIntentForPackage(getPackageName());
        // libreria sfogliabile (Android Auto): AutoLibreria legge files/auto.json scritto dall'app
        MediaLibrarySession.Builder b = new MediaLibrarySession.Builder(this, conSalti, new LibreriaAuto());
        if (apri != null) {
            b.setSessionActivity(PendingIntent.getActivity(this, 0, apri,
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        }
        session = b.build();
    }

    @Override
    public MediaLibrarySession onGetSession(@NonNull MediaSession.ControllerInfo controllerInfo) {
        return (MediaLibrarySession) session;
    }

    /** Android Auto: albero della libreria e scelte fatte in auto (che arrivano solo con l'id). */
    private final class LibreriaAuto implements MediaLibrarySession.Callback {
        @NonNull @Override
        public ListenableFuture<LibraryResult<MediaItem>> onGetLibraryRoot(@NonNull MediaLibrarySession s, @NonNull MediaSession.ControllerInfo b, LibraryParams params) {
            if (auto(s, b)) {
                reg("auto collegata: " + b.getPackageName());
                AutoFeed.aggiorna(PlaybackService.this, false);
                android.os.Bundle x = params != null ? new android.os.Bundle(params.extras) : new android.os.Bundle();
                x.putAll(AutoLibreria.stile(AutoLibreria.GRIGLIA)); // aspetto predefinito: griglia; ogni elenco può dire il suo
                LibraryParams p = new LibraryParams.Builder().setExtras(x).setRecent(params != null && params.isRecent).setOffline(params != null && params.isOffline).setSuggested(params != null && params.isSuggested).build();
                return Futures.immediateFuture(LibraryResult.ofItem(AutoLibreria.radice(), p));
            }
            return Futures.immediateFuture(LibraryResult.ofItem(AutoLibreria.radice(), params));
        }

        @NonNull @Override
        public ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> onGetChildren(@NonNull MediaLibrarySession s, @NonNull MediaSession.ControllerInfo b,
                @NonNull String parentId, int page, int pageSize, LibraryParams params) {
            if (auto(s, b)) AutoFeed.aggiorna(PlaybackService.this, false); // viaggio lungo: anche sfogliando, non più di un giro ogni 10 minuti
            List<MediaItem> l = AutoLibreria.figli(PlaybackService.this, parentId);
            int da = Math.max(0, page) * Math.max(1, pageSize), a = Math.min(l.size(), da + Math.max(1, pageSize));
            return Futures.immediateFuture(LibraryResult.ofItemList(da < l.size() ? ImmutableList.copyOf(l.subList(da, a)) : ImmutableList.of(), params));
        }

        @NonNull @Override
        public ListenableFuture<LibraryResult<MediaItem>> onGetItem(@NonNull MediaLibrarySession s, @NonNull MediaSession.ControllerInfo b, @NonNull String id) {
            MediaItem m = AutoLibreria.voce(PlaybackService.this, id);
            return Futures.immediateFuture(m != null ? LibraryResult.ofItem(m, null) : LibraryResult.ofError(LibraryResult.RESULT_ERROR_BAD_VALUE));
        }

        /** Android Auto sul telefono o Android nell'auto. */
        private boolean auto(MediaSession s, MediaSession.ControllerInfo c) { return s.isAutoCompanionController(c) || s.isAutomotiveController(c); }

        /** Comandi di cuffie, casse, auto, orologi e altre app: nel registro, per capire chi ha fermato o fatto saltare. */
        @Override
        public int onPlayerCommandRequest(@NonNull MediaSession s, @NonNull MediaSession.ControllerInfo c, int comando) {
            if (!app(c)) reg("comando " + comando + " da " + c.getPackageName() + dove());
            return MediaLibrarySession.Callback.super.onPlayerCommandRequest(s, c, comando);
        }
        @Override
        public boolean onMediaButtonEvent(@NonNull MediaSession s, @NonNull MediaSession.ControllerInfo c, @NonNull Intent i) {
            android.view.KeyEvent k = i.getParcelableExtra(Intent.EXTRA_KEY_EVENT);
            if (k != null && k.getAction() == android.view.KeyEvent.ACTION_DOWN)
                reg("tasto " + android.view.KeyEvent.keyCodeToString(k.getKeyCode()) + " da " + c.getPackageName() + dove());
            return MediaLibrarySession.Callback.super.onMediaButtonEvent(s, c, i);
        }

        /** L'app stessa: i suoi elementi sono già completi e non si toccano (solo l'auto e le altre app mandano il solo id). */
        private boolean app(MediaSession.ControllerInfo c) { return getPackageName().equals(c.getPackageName()); }

        /** L'auto manda il solo id: qui si completa. */
        @NonNull @Override
        public ListenableFuture<List<MediaItem>> onAddMediaItems(@NonNull MediaSession s, @NonNull MediaSession.ControllerInfo c, @NonNull List<MediaItem> voci) {
            boolean daCompletare = false;
            for (MediaItem m : voci) if (m.localConfiguration == null) daCompletare = true;
            if (!daCompletare) return MediaLibrarySession.Callback.super.onAddMediaItems(s, c, voci); // elementi dell'app: già completi
            List<MediaItem> l = new ArrayList<>();
            for (MediaItem m : voci) {
                if (m.localConfiguration != null) { l.add(m); continue; }
                MediaItem x = AutoLibreria.voce(PlaybackService.this, m.mediaId);
                if (x != null && x.localConfiguration != null) l.add(x);
            }
            return Futures.immediateFuture(l);
        }

        @NonNull @Override
        public ListenableFuture<MediaSession.MediaItemsWithStartPosition> onSetMediaItems(@NonNull MediaSession s, @NonNull MediaSession.ControllerInfo c,
                @NonNull List<MediaItem> voci, int indice, long pos) {
            if (voci.size() == 1 && voci.get(0).localConfiguration == null) {
                String id = voci.get(0).mediaId;
                if (id.startsWith("mus:")) { // musica recente: tutta la lista, dal brano in cui si era
                    Object[] f = AutoLibreria.braniMusica(PlaybackService.this, id);
                    if (f != null) {
                        attributi(true);
                        if (player != null) { player.setSkipSilenceEnabled(false); player.setShuffleModeEnabled(false); player.setPlaybackSpeed(1f); }
                        voceForte(false);
                        elaborazione(false, false);
                        @SuppressWarnings("unchecked") List<MediaItem> brani = (List<MediaItem>) f[0];
                        return Futures.immediateFuture(new MediaSession.MediaItemsWithStartPosition(brani, (int) f[1], (long) f[2]));
                    }
                }
                if (id.startsWith("libro:")) { // un libro: tutti i suoi file, dal punto in cui si era
                    Object[] f = AutoLibreria.fileLibro(PlaybackService.this, id.substring(6));
                    if (f != null) {
                        attributi(false);
                        suonoDi(id);
                        @SuppressWarnings("unchecked") List<MediaItem> file = (List<MediaItem>) f[0];
                        return Futures.immediateFuture(new MediaSession.MediaItemsWithStartPosition(file, (int) f[1], (long) f[2]));
                    }
                }
                MediaItem x = AutoLibreria.voce(PlaybackService.this, id);
                if (x != null && x.localConfiguration != null) {
                    if (eRadio(x)) { radio = AutoLibreria.radioPreferite(PlaybackService.this, x); attributi(true); }
                    else attributi(false);
                    suonoDi(id);
                    long da = id.startsWith("e") ? AutoLibreria.posizione(PlaybackService.this, id) : C.TIME_UNSET;
                    return Futures.immediateFuture(new MediaSession.MediaItemsWithStartPosition(ImmutableList.of(x), 0, da));
                }
            }
            return MediaLibrarySession.Callback.super.onSetMediaItems(s, c, voci, indice, pos);
        }
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        salvaPosizione();
        if (player == null || !player.getPlayWhenReady() || player.getMediaItemCount() == 0) {
            stopSelf();
        }
    }

    @Override
    public void onDestroy() {
        salvaPosizione();
        try { android.media.AudioManager am = (android.media.AudioManager) getSystemService(AUDIO_SERVICE); if (am != null && richiamoCuffie != null) am.unregisterAudioDeviceCallback(richiamoCuffie); } catch (Exception ignorata) { }
        fermaRete();
        main.removeCallbacksAndMessages(null);
        if (effetto != null) { effetto.release(); effetto = null; }
        if (session != null) {
            session.getPlayer().release();
            session.release();
            session = null;
            player = null;
        }
        super.onDestroy();
    }
}
