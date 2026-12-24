# Sintonia: user manual

[Italiano](manuale.md) · [Feature list](features.md) · [Back to README](../README.md)

Version 1.3.2. Button names are those of the app in English.

## Contents
1. [Installing](#1-installing)
2. [First start](#2-first-start)
3. [How the app is organised](#3-how-the-app-is-organised)
4. [The library: grid, folders and gestures](#4-the-library-grid-folders-and-gestures)
5. [Podcasts](#5-podcasts)
6. [Queue, New and playlists](#6-queue-new-and-playlists)
7. [Downloads](#7-downloads)
8. [The player](#8-the-player)
9. [Audiobooks](#9-audiobooks)
10. [Radio](#10-radio)
11. [Music](#11-music)
12. [Android Auto, widgets and shortcuts](#12-android-auto-widgets-and-shortcuts)
13. [Backup and sync](#13-backup-and-sync)
14. [Settings (More)](#14-settings-more)
15. [Troubleshooting](#15-troubleshooting)

---

## 1. Installing

| From | How |
|---|---|
| **GitHub** | Download the APK from the latest [Release](https://github.com/perpetux/Sintonia/releases/latest) and open it on your phone (Android asks you to allow installs from that app). |
| **Obtainium** | Add `https://github.com/perpetux/Sintonia`: updates arrive by themselves. |
| **Google Play** | During closed testing: join as a tester, then install from the Play Store. |

Android 7 or later. The GitHub and Play Store versions are signed with different keys: to switch, see
[§13](#13-backup-and-sync).

The GitHub version checks for a new official release at most once a day and shows **New version · Update now**; you can
also check by hand in **More → Sintonia**.

## 2. First start

1. Pick the **language** (English, Italian, Spanish, French, German) and the **theme** (automatic, light, dark).
2. The podcast library is empty: tap **Search podcasts** or **Import from another app**.
3. To bring your podcasts from another app (Pocket Casts, AntennaPod…), export an **OPML** file there and open it with
   **Import OPML**.

No account is needed.

## 3. How the app is organised

Sintonia has four **sections**: **Podcasts**, **Audiobooks**, **Radio**, **Music**.

- **Switch section**: the first tab of the bottom bar shows the section name with a small arrow: **tap it again** when
  you are already there (at the top) or **long-press it**. The title at the top left works too.
- **Bottom bar**
  - Podcasts: **Library · New · Queue · Downloads · More**
  - Audiobooks, Radio and Music: **Library · Search · More**
- **Mini player**: the strip above the bar with what is playing. Tap it or drag it up to open the player; drag the player
  down or press back to close it.
- **More** shows the settings of the current section first, then those of the whole app.

There is a single player: if you start a radio while an episode was playing, the episode stays where it was and you find
it again when you go back to Podcasts.

## 4. The library: grid, folders and gestures

The Podcasts library (and the Favourites of Radio and Music) is a grid of covers you arrange like your phone's home
screen.

| Gesture | What it does |
|---|---|
| **Tap** a cover | Opens the podcast (or starts the radio) |
| **Tap the play button** on a large cover | Plays the next episode |
| **Long press and release** | Selects the item (orange outline) and shows the bottom bar: **Select, Size, Move to, Played, Delete** (on a folder: Select, Size, Rename, Open, Delete) |
| **Long press and move** | Moves the item; the other covers make room |
| **Two-finger pinch** (fingers together) | Multi-select: tap to tick; hold a ticked item and move to drag them all |
| **Tap on empty space** with a folder open | Closes the folder |

**Sizes**: every podcast can be small (1×1), wide (2×1) or large (2×2); large ones show the next episode with a play
button. **Folders** come in four sizes: small, medium, large and wide; inside large folders you can tap the covers
directly.

**Create a folder**: the **+** button at the top → **New folder**, or select several podcasts and tap **Folder**, or
**Move to → New folder** from the long-press bar.

**Sort and view** (button at the top of every section, or first row of More): grid order (manual by dragging, name,
latest episode, recently added, most unplayed; folders follow the same order), **columns** (3, 4 or 5, per section) and
**badge on covers** (new episodes, unplayed, dot or nothing). Moving an item by hand switches back to manual order.

## 5. Podcasts

### Finding and adding
- **Search** (magnifier at the top): searches the Apple Podcasts directory. With an empty search box you see your
  country's **top charts** by category. Before new podcasts, **your own episodes** that match are listed (titles, show
  notes and transcripts).
- **+ → Add from RSS address**: paste a feed URL.
- **+ → Import OPML** and **More → Export OPML** move your list from and to other apps.

### The podcast page
- Filters **All · Unplayed · Downloaded**, search in episodes, seasons with their names.
- **Subscribe** if you opened it from search.
- **Bell**: notification when a new episode of that podcast comes out.
- **Heart**: adds the podcast to your **Favorites** (see New).
- **Gear** (podcast settings): speed, **Skip intro**, **Skip outro**, **Clearer voice**, **Volume boost**, **Download new
  episodes**, **Keep downloaded**, **Episode order** (automatic, newest, oldest, shortest, longest; serial shows start
  from the first). Each one can stay **General** (as for all podcasts) or apply to this podcast only.

### Episodes
- **Tap** an episode: sheet with **Play, Play next, Play last**, **Download / Delete file**, **Played / Unplayed**,
  **Archive**, **Add to playlist**, its bookmarks and show notes.
- **Swipe right**: archive (with **Undo**). **Swipe left**: add to the queue.
- **Long press**: episode multi-select, with group actions in the bar.
- **Show archived / Hide archived** at the bottom of the list.

### New-episode notifications
Turn the bell on for the podcasts you care about. How often Sintonia checks (15 minutes to 12 hours) is in **More →
Notifications**; tapping **Podcasts with notifications** checks right away.

## 6. Queue, New and playlists

- **New**: new episodes from all your podcasts (released since you subscribed, for 14 days or until you play or archive
  them), plus the ones you started.
- **New → Favorites**: only the new episodes of the podcasts you pick (with the heart or **Choose podcasts**). New releases
  show up there by themselves; **Play** goes through them in a row. The chosen filter is remembered.
- **Queue**: your listening order with its total length. Drag the handle to reorder, swipe to remove. An episode you
  interrupt to play another one goes back to the top.
- **At end of queue** (More → Player):
  - **Stop**;
  - **Podcast**: continue with the next unplayed episode of the same podcast;
  - **Smart** (default): plays what you would choose, learning your habits (what you play after a podcast, at what
    time, on weekdays or holidays, what you abandon). Until it has learnt enough it plays the next episode of the same
    podcast. At the bottom of the Queue, **Up next, automatically** says what comes next and why.
- **Playlists** (button in the Queue): **Smart** (rules: which podcasts, played or not, released in the last days,
  length, downloaded only, order) or **Manual** (add from an episode's sheet → **Add to playlist**). From a playlist:
  **Play** or **Add to queue**.

## 7. Downloads

- Download an episode from its sheet or from multi-select. Downloads **keep going with the app closed**, resume where
  they stopped and retry when the network drops.
- **Global rules** in **More → Downloads** (download new episodes, how many to keep, Wi-Fi only…), with per-podcast
  exceptions in the podcast settings.
- **Downloads** tab: in progress and downloaded; a **trash** button on every row deletes the file.
- Some phones (Xiaomi, Huawei, Oppo…) stop apps you swipe away: **More → Downloads → Downloads with the app closed**
  opens the autostart and battery settings so you can allow Sintonia.

## 8. The player

### Tabs
**Playing · Notes · Chapters · Transcript · Bookmarks** (Chapters and Transcript only when the episode has them).

### Controls
- **Skip back / forward** by 10–30 s and 15–60 s (More → Player).
- **Speed**: per podcast or per book. The same sheet has **Volume boost**.
- **Silence**: shortens long pauses without clipping words.
- **Equalizer** (More → Audio output, Speed menu of podcasts and books, **Sound** button in the Music and Radio players): 10 bands,
  ready-made and personal curves, separate for Music, Talk and Radio; it also applies in Android Auto.
- **Clearer voice** (speech equaliser and gentle compression) and **Even volume**: in More → Player and per podcast.
- **Timer**: minutes, **End of episode** or **End of chapter**. The volume fades in the last 10 seconds. With **Shake to
  extend the sleep timer** on, shaking the phone restarts the timer (even right after it paused).
- **Bookmark**: adds a named bookmark where you are. All bookmarks in **More → Bookmarks**.
- **Queue**: opens the queue without closing the player.

### Chapters and transcripts
- Chapters come from the feed or the files (MP3 with ID3 chapters, M4B). **Untick** a chapter (an ad, for example) and it
  is skipped.
- Transcripts (from feeds that publish them) follow the audio: tap a line to jump there, search the text.

Your position is saved continuously: you resume exactly where you were, even if Android killed the app.

## 9. Audiobooks

### Adding books from the phone
**More → Add a folder**, then choose how to read it (Sintonia suggests the most likely one and shows how many books each
gives):
- **One book**: the whole folder is one book;
- **Every folder is a book**: each subfolder is a book;
- **Folders are authors**: subfolders per author, with one book per folder inside.

Or **Add a single file** for one M4B/MP3. **Refresh the library** rescans the folders.

### Pages
At the top choose **Home · Library · Series · Authors**; with more than one source, the menu in the header picks **On
this phone**, **Audiobookshelf** or **Telegram**.
- **Home**: shelves **Continue listening**, **Favorites**, **Continue the series**, **Recently added**.
- **Library**: search including chapters, filters by author, series, narrator, genre, tag and language; from **Sort and
  view**: nine orders, grid or list, columns, grouping.
- **Book page**: cover, synopsis and length (fetched online from the public Audible catalogue and Google Books; **Search
  the synopsis** to try again), chapters, series, **Play / Continue**.
- **Book ⋯ menu**: favourite, edit (title, author, series and number), cover (from the folder, the internet or your
  gallery), join or split, hide.
- **Series**: in number order, with titles that may belong to it, added with one tap.
- **Series ⋯ menu** (on the card or on its page): mark the whole series as played or unplayed, edit name, author, books and
  numbers, hide. Hidden series are in More → **Hidden series**.

### Listening
- Speed and silence settings per book.
- **Auto rewind** (More → Player): goes back 2–20 s when you resume.
- After jumping to a chapter or bookmark, **Back to…** takes you back where you were.
- Bookmarks with a note and a type: **Favorite, Note, Quote, Revisit**.

### Audiobookshelf
**More → Connect a server**: address, user and password of your Audiobookshelf server (2.26 or later). Choose which
**Libraries** to show. Books stream with chapters; progress and bookmarks sync with the server both ways; **Download**
for offline listening. **Disconnect** removes the server.

### Telegram (GitHub version only, in progress)
**More → Sign in to Telegram** with your number, the code and your password if you have one. Then pick the **Channels**
where your audiobooks or music are and which section they go to. Sintonia uses the Telegram API and is not an official
Telegram app; the session stays encrypted on the phone.

## 10. Radio

- Filters: **Favourites · Search ·** your country **· Genres · Countries · Recent · Songs**.
- Tap a station to play it; the **Favourite** heart in the player adds it to **Favourites**, a grid with folders and
  sizes like the podcasts one.
- **Songs**: titles that were on air while you listened (tap to copy).
- **+ → Add from address**: any station from an http, M3U, PLS or HLS address, with editable name and image.
- Next and previous (also from headphones) switch to the next or previous favourite. If the network drops, the radio
  reconnects by itself.

## 11. Music

The Music section reads the songs stored on your phone (it asks for permission the first time).

- Tabs **Favorites · Albums · Artists · Songs · Genres · Playlists · Folders**: hide and reorder them from the menu.
  Favorites (pinned albums, artists, playlists) is a free grid with folders and sizes.
- Sorting, fast scroll with the letter on the side, **Shuffle** button.
- **A real queue**: from the player, drag to reorder, swipe to remove; shuffle shows the real order.
- **⋯ menu** of albums and songs: add to queue, properties, share, search details and cover, change cover, write to files.
- **More → Music folders**: choose which phone folders to read.
- **More → Fix details and covers**: checks albums and songs against MusicBrainz, Deezer and iTunes. Safe fixes are
  applied automatically, doubtful ones go to **To review**. Fixes stay in the app; they are written to the files only if
  you ask. **Remove all corrections** goes back to the original data.
- Audio options: ReplayGain, play when headphones connect, rewind before skipping back, remember shuffle.

## 12. Android Auto, widgets and shortcuts

- **Android Auto**: the **Home** tab is **Continue listening** across all sections (episodes, audiobooks, music, radio),
  latest first, shown as a grid of covers like the other tabs. **Podcasts** starts with the new episodes, then Queue, Favorites, New, Downloaded and all podcasts: when
  the car connects the app refreshes the feeds by itself, even if it is closed. **Audiobooks** has the ones in progress,
  the next books of your series, similar titles, favorites and the latest added. **Radio & music** has favorite and recent
  stations and the last lists you played. When an episode ends, the next one (queue or smart play) starts even if the app
  on the phone is closed. When you reopen the app, you find what you were playing in the car.
- **Widgets**: long-press the home screen → Widgets → Sintonia (4×1 or 4×2).
- **Shortcuts**: long-press the Sintonia icon: **Resume**, **Queue**, favourite radio.
- Controls from headphones, notification, lock screen and Bluetooth: play/pause, and next/previous become skips.

## 13. Backup and sync

- **More → Export full backup**: one file with library, folders, progress, queue, playlists and settings. **Restore a
  backup** puts it back (on another phone too; covers are downloaded again).
- **Google Drive sync** (optional): turn it on in More and pick your account. Data goes to a hidden folder in your Drive
  that only Sintonia can see; across phones the most recent change wins. **Sync now** forces a round. When you turn it
  off you can also delete the data from Drive.
- **Moving between GitHub and Play Store versions**: export a full backup, uninstall, install the other version and
  restore.

Audiobooks from the phone are not in the backup (folder permissions don't move between phones): add the folders again.

## 14. Settings (More)

| Group | Main items |
|---|---|
| Podcasts | Sort and view, Refresh podcasts, Statistics, Bookmarks, Import/Export OPML |
| Player | Skip back, Skip forward, Trim silence, Volume boost, Clearer voice, Even volume, Shake to extend the sleep timer, At end of queue |
| Downloads | Global rules, Downloads with the app closed |
| Notifications | Check frequency, Podcasts with notifications |
| Audiobooks | Sort and view, Folders, Add a single file, Hidden books, Auto rewind, Audiobookshelf, Telegram |
| Radio | Sort and view, Add from address, Favourites |
| Music | Sort and view, Music folders, Rescan phone music, audio options, Details and covers |
| General settings | Theme, Language, Backup, Sintonia |
| Backup | Export, Restore, Google Drive |
| Sintonia | Version, Updates (GitHub), Source code, Privacy, Support Sintonia |

**Statistics**: total listening time, this week, this month, last 7 days, time saved by speed and silences, by section,
most played podcasts.

## 15. Troubleshooting

**Downloads stop when I swipe the app away.** More → Downloads → Downloads with the app closed: allow autostart and
remove battery restrictions for Sintonia.

**New-episode notifications don't arrive.** Check that the podcast's bell is on, that Sintonia's notifications are
allowed in Android and, on Xiaomi and similar phones, the battery settings above.

**A podcast doesn't update.** More → Refresh podcasts. If the feed no longer answers (show ended or moved to an exclusive
platform), Sintonia can't read it.

**Streaming resumes at the wrong spot.** Some podcasts insert different ads every time and the content shifts: download
the episode for an exact position.

**No synopsis or length for an audiobook.** Book page → **Search the synopsis**. If the title isn't in the Audible or
Google Books catalogues, fix title and author from the ⋯ menu.

**Report a problem or suggest an idea**: [GitHub Issues](https://github.com/perpetux/Sintonia/issues/new/choose), with
the version (More → Sintonia → Version), your phone and the steps to reproduce.
