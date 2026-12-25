# Sintonia: feature list

[Italiano](funzioni.md) · [User manual](manual.md) · [Back to README](../README.md)

Everything free, for everyone. No ads, no account, no subscription. Your data stays on your phone.
Up to date with version 1.3.2.

## General
- Four sections in one app: **Podcasts**, **Audiobooks**, **Radio**, **Music**; switch from the first bottom tab,
  which shows the section name (tap again or long-press), or from the title at the top left
- One player for everything, with an always-visible mini player and controls from the notification, lock screen,
  headphones and Bluetooth
- **Android Auto**: Home with **Continue listening** across podcasts, audiobooks, music and radio, latest first; new
  episodes (feeds refreshed when the car connects), audiobooks with sequels and similar titles, radio and recent music in
  the other tabs; when an episode ends the next one starts even if the app on the phone is closed
- Home screen **widgets** (4×1 and 4×2): cover, title, skip back, play/pause, skip forward
- **Shortcuts** when you long-press the app icon: Resume, Queue, favourite radio
- Themed icon (Android 13+)
- Light, dark or automatic theme; English, Italian, Spanish, French and German
- TalkBack labels on every icon-only button; respects "Remove animations"
- **Listening statistics**: total time, this week and month, last 7 days, time saved by speed and silences, by
  section, most played podcasts
- **Full backup** to a file and restore (also to move between the GitHub and Play Store versions)
- **Optional sync between phones** through your own Google Drive (hidden app folder)
- In-app updates (GitHub version only): notice when an official release is out, install with one tap

## Library (Podcasts, Radio, Music)
- Artwork grid with 3, 4 or 5 columns per section, in your own order by dragging or by name, latest episode, recently
  added, unplayed episodes (**Sort and view** sheet in every section)
- **Folders in four sizes** (small, medium, large, wide) like on the Android home screen, with covers you can tap
  directly inside large folders
- Every item can be small (1×1), wide (2×1) or large (2×2), with its next episode ready to play
- Long press = action bar (Select, Size, Move to, Played, Delete)
- Two-finger pinch = multi-select; drag several items at once
- Badge on covers of your choice: new episodes, unplayed, dot or nothing

## Podcasts
- Search millions of podcasts (Apple Podcasts directory), your country's top charts by category when the search box
  is empty, add any RSS feed
- **OPML** import and export (folders are created on import if the file has them)
- Podcast page: all / unplayed / downloaded, search in episodes, sort by date or length, seasons in order for serial
  shows, season names and dividers (Podcasting 2.0)
- Episode **multi-select**, **archive** (show/hide archived), **swipe actions** (right archives with Undo, left adds
  to the queue)
- **New**: new episodes from all your podcasts, with a counter on the tab
- **Favorites**: a feed with only the new episodes of the podcasts you pick, also usable in smart playlists
- **Queue** with total length, drag to reorder, "Play next" and "Play last"; an interrupted episode goes back to the top
- **When the queue ends**: stop, continue with the podcast, or **smart play** (learns your habits: what you play after
  a podcast, at what time, what you abandon; the Queue shows what comes next and why)
- **Playlists** inside the Queue: smart (rules: podcasts, played state, release date, length, downloaded only, order)
  and manual; play all or add to the queue
- **Downloads** with global and per-podcast rules (download new episodes, keep N downloaded, Wi-Fi only) that keep
  going with the app closed, with resume and retries; trash in Downloads
- **New-episode notifications** for the podcasts you choose (bell), checked every 15 min, 30 min or longer
- Search in **all your episodes** (titles, show notes and saved transcripts)
- Podcasting 2.0: hosts and guests, "Support the podcast" links, chapters, transcripts
- Per-podcast settings: speed, skip intro, skip outro, clearer voice, voice boost, downloads, episode order,
  notifications

## Player
- Tabs **Now playing · Notes · Chapters · Transcript · Bookmarks**
- Per-podcast or per-book speed
- 10-band **equalizer** for Music, Talk and Radio, with ready-made and personal curves
- Gentle **Trim silence** (only pauses longer than 350 ms are shortened, word endings are not clipped)
- **Voice boost**, **clearer voice** (speech equaliser and gentle compression) and **even volume**
- **Chapters** from the feed and from files (ID3 CHAP in MP3, Nero and QuickTime chapters in M4B); chapters you can
  untick are skipped while playing
- **Transcripts** from the feed (JSON, WebVTT, SRT, HTML) that follow the audio: tap a line to jump, search the text
- Named **bookmarks**; full list in More → Bookmarks
- **Sleep timer** (minutes, end of episode, end of chapter), volume fades in the last 10 seconds, **shake to extend**
- Configurable skip back and forward (10–60 s)
- Resumes exactly where you stopped, even if Android kills the app

## Audiobooks
- **On the phone**, modelled on Voice: pick a folder (one book, every folder is a book, or folders are authors, with a
  suggestion) or a single file
- Chapters from the files in natural order and from chapters stored inside M4B/MP3 files
- **Home with shelves** (Continue listening, Favourites, Continue the series, Recently added), **Library**,
  **Series**, **Authors**, with book, series and author pages
- **Synopsis and length** fetched online (public Audible catalogue, then Google Books)
- Filters by author, series, narrator, genre, tag and language; nine sort orders; **favourites**; hidden books
- Series with numbers, group by author or series, **join and split** books, suggestions to complete a series;
  mark a whole series as played or unplayed, edit it or hide it
- Cover from the folder, the file, the internet or your gallery
- Speed and silences per book, **rewind on resume** (2–20 s), "Back to…" after a jump
- Bookmarks with a note and a type (Favourite, Note, Quote, Revisit)
- **Audiobookshelf**: connect your own server (2.26+), libraries, series, covers, streaming with chapters, progress
  and bookmarks synced both ways, downloads for offline listening
- **Telegram** (GitHub version only, in progress): sign in with your own account, pick the channels with your
  audiobooks and music, stream and download

## Radio
- Thousands of stations from [radio-browser.info](https://www.radio-browser.info): Search, local country, Genres,
  Countries
- **Favourites** in the same grid with folders and sizes; **Recent**; **Songs** heard (title on air)
- Add any station by URL (also M3U, PLS and HLS), with editable name and image
- Automatic reconnection; next/previous switch to the next/previous favourite; sleep timer

## Music (the songs on your phone)
- Tabs Favourites, Albums, Artists, Songs, Genres, Playlists, Folders (hide and reorder them)
- Sorting with intelligent sorting, fast scroll, Shuffle button
- A Favourites grid you arrange yourself, with folders and sizes
- **A real queue**: drag to reorder, swipe to remove; shuffle that shows the real play order
- Album types (album, EP, single, live, compilation…), multiple artists per song, song properties, share
- **Fix data and covers** with MusicBrainz, Deezer and iTunes, in the app or written to the files; check new albums
- ReplayGain volume normalisation, play when headphones connect, rewind before skipping back, remember shuffle
- Choose which phone folders to read

## Privacy
- No account, no analytics, no Sintonia server
- The app only talks to the services you use (feeds, Apple Podcasts directory, radio-browser, MusicBrainz/Deezer/
  iTunes, Audible/Google Books for synopses, your Audiobookshelf server, Google Drive and Telegram only if you turn
  them on)
- [Full privacy policy](https://perpetux.github.io/Sintonia/privacy.html)
