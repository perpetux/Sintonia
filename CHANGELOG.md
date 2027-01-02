# Changelog

Versioned releases are published on [GitHub Releases](https://github.com/perpetux/Sintonia/releases).
Every change on `main` also produces a test build ("latest build").

## Unreleased
- Streaming episodes are kept on the phone while you listen: resuming hours later continues from exactly the same point, even if the podcast changes its ads, and without network. The copy is deleted when the episode ends, or after 3 days without listening
- Finished episodes are marked as played also when the feed or the stream declares a wrong length, when the next one starts by itself, or when you leave them in the last 30 seconds
- Episode lists follow the player live: time left and progress bar always match where you are; the real length of the file is kept over the one declared by the feed; a finished episode starts again from the beginning
- Tapping a podcast or a book, its cover grows into the page, and shrinks back when you return
- New: "Remove from New" for one episode, several or all, without archiving them; the dot on the cover goes off too
- The Android notification of an episode goes away when you remove it from New, archive it, play it or open its podcast

## 1.5.0 (2026-12-29)
- New look: ivory paper background, Archivo typeface, new headphones icon, amber for what is selected or in progress
- New bottom bar: the edge rises over the open tab and its name takes the place of the icon; the bar lowers while scrolling; swipe sideways on it to change section
- Sections: a sheet with four tiles, each with the covers you listened to last; the chosen tile widens into the section; four small squares next to the name show where you are
- The player takes the colors of the cover and blends from one track to the next; album, artist and playlist pages open with a large cover
- Controls to touch: dial and countdown for the sleep timer, bass and treble, go to a point, text that follows the voice, statistics bars
- Small movements: icons that change after a tap, the cover flying from the mini player to the player, wave bars while waiting
- Streaming episodes and audiobooks: if the network drops, playback resumes by itself from the same point when it comes back (it keeps trying for 9 minutes, screen off included)
- Android Auto: Repeat left on from the music no longer stays on episodes, audiobooks and radio; episodes and audiobooks chosen in the car play at their own speed
- Podcast playlists show the covers of the podcasts they contain
- Selecting episodes: "More" always offers "Add to playlist" and "After this one"
- Messages no longer cover the pause button in the player; the bottom tab stays lit in inner pages
- The number on a podcast cover disappears when you open the podcast, like the dot
- GitHub version: checks for an official release each time the app opens
- Descriptions from the audiobook catalogues are read as plain text only
- Ready for Android devices with 16 KB memory pages

## 1.4.0 (2026-12-26)
- Android Auto: covers in a grid, Home with "Continue listening" from every section, new episodes at the top of Podcasts, audiobook shelves, radio and music together; feeds are read again when the car connects
- After the car, the app reopens on what you were listening to even if the player was closed
- "Order and view" in every section; the section button shows the section name
- Audiobooks: much faster library with thousands of books, covers kept on the phone, length and series from the Audible catalogue, progress kept when the library is refreshed
- Speaker or headphones disconnected: choose Pause or Continue; an episode cut off by the network resumes instead of being marked as played; player log in More
- Going back finds the same point of the list
- Sync between two phones: a podcast is removed from the other phone only when you unsubscribe; a feed that does not answer no longer removes it, and no longer breaks folders, order or queue
- Sync: played, archived and in-progress marks also reach episodes that arrive later; an episode loaded and paused moves to the newer position; a phone with a wrong clock no longer wins every time
- Feeds: played, started, archived, queued or bookmarked episodes are kept even if the feed is empty, shortened or changes its identifiers; a moved feed is followed only if the new address works
- Saving: if the phone is out of space you are told and the app keeps trying; a damaged entry no longer stops the app from opening
- Restore: only a real Sintonia backup is accepted
- Music: writing tags to files keeps a copy of the original until the new file has been checked, and writes only the fields you corrected; playlists no longer lose tracks after correcting or undoing corrections; folders of favorites no longer empty at restart
- Audiobookshelf: a paused book no longer overwrites newer progress from the server; bookmarks made offline are sent later; a finished book starts again from the beginning
- Audiobooks: removing a folder keeps your progress for 180 days
- Android backup: the Telegram session is no longer included
- Downloading several episodes at once and the end-of-episode timer (the queue no longer loses an item) fixed
- Player easier to read, Large folder with whole covers and names, order choices all visible in "Order and view"
- Dot on podcast covers: it now follows the latest episode only, and disappears when you open the podcast or start, finish or archive that episode
- Audiobooks: ⋯ menu for a whole series: mark as played or unplayed (with undo), edit name, author, books and numbers, hide; hidden series are listed in More
- Equalizer: 10 bands with live curve, 10 ready-made curves and your own, separate for Music, Talk (podcasts and audiobooks) and Radio; it also applies in Android Auto with the app closed and works on every phone, with automatic headroom so raised bands do not distort
- Favorites for podcasts: pick them with the heart, their new episodes gather by themselves in New → Favorites; favorites can be used as a smart playlist rule
- Android Auto: Favorites list; number of new episodes under each podcast; played and in-progress marks
- Android Auto: episodes notified while the app was closed are now listed in the car (before, they appeared only after opening the app)
- Notifications: feed items without audio are ignored
- License: GPL-3.0-or-later (open source), with an additional permission for Google Play services and Play Billing
- User manual and full feature list in `guide/` (English and Italian)
- Telegram audiobooks: series taken from the Audible catalogue when the caption has no series line; series lines found in every caption of a book, "Volume 2 - Series" understood, series lines no longer read as the author

## 1.3.2 (2026-12-16)
- Android Auto: when an episode ends, the next one (queue or smart playback) starts even if the app on the phone is closed
- Android Auto: after disconnecting during an audiobook, the app reopens on the book instead of loading a podcast over it
- Episode selection: the "More" menu only shows actions that apply to the selected episodes
- License: all rights reserved (the code stays public to read)
- In-app update for the GitHub version: notice when an official release is out

## 1.3.1 (2026-12-16)
- Fix: episode transcripts were broken in 1.3.0
- Fix: Music "Fix data and covers" stopped working; the cover chosen for a track without an album was not applied
- Fix: a folder emptied or removed elsewhere stayed open on screen
- Music: library and covers are kept on the phone and appear instantly when reopening; the phone is re-read quietly in the background
- Audiobooks: current chapter on the "Continue listening" card
- Accessibility: TalkBack labels on every icon-only button, in 5 languages

## 1.3.0 (2026-12-14)
- Audiobooks redesigned: Home with shelves, Library, Series and Authors, with book, series and author pages and synopsis fetched online
- Audiobooks: filters by author, series, narrator, genre and language, nine sort orders, favourites
- Audiobookshelf resumes at the right spot after Android Auto
- Fix: after an audiobook or a radio (also started from the car), a late "finished" signal could mark the newly chosen episode as played
- Smaller, optimised app code (R8), as required by Google Play

## 1.2.3 (2026-12-12)
- Skip silence is gentler: only pauses longer than 350 ms are shortened and more of each pause is kept, so word endings are no longer clipped
- Home screen widgets (4×1 and 4×2): cover, title, skip back, play/pause, skip forward
- Android Auto: browse Queue, New, Downloaded, Podcasts, favourite radios and audiobooks, and play from the car
- Clearer voice (speech equaliser and gentle compression, also per podcast) and Even volume (compressor and limiter) for podcasts and audiobooks
- Search in all your episodes (titles, show notes and saved transcripts) before new podcasts; a transcript result starts playing at that point
- Transcripts from the feed (Podcasting 2.0: JSON, WebVTT, SRT, HTML): Transcript tab in the player that follows the audio, tap a line to jump, search in the text; saved on the phone
- Smart play: when the queue ends, Sintonia plays what you would choose (what you usually play after that podcast, at that time of day, your favourites; less of what you abandon). Until it has learnt enough it plays the next unplayed episode of the same podcast. The Queue shows what comes next and why

## 1.2.1 (2026-12-11)
- Audiobookshelf: sign in to your server (2.26+ tokens, renewed automatically), libraries, books with series and covers, streaming with chapters, progress and bookmarks synced both ways, downloads for offline listening, Phone / Audiobookshelf filter
- Audiobooks: chapters stored inside the files (M4B Nero and QuickTime chapters, MP3 ID3 chapters), shown as one chapter list with the seek bar on the current chapter
- Audiobooks: "Back to…" after jumping to another chapter or bookmark, "End of chapter" timer inside M4B files
- Audiobooks: add a single file, series with number, group the library by author or series, join / split books
- Audiobooks: cover from the internet (Apple audiobooks and ebooks catalogue) or from the phone
- Audiobooks: bookmarks with a note, a type (Favourite, Note, Quote, Revisit), 15-second nudge and filters
- Sleep timer: the volume fades out in the last 10 seconds
- New Audiobooks section, modelled on Voice: pick a folder (one book, every folder is a book, or folders are authors, with a suggestion), chapters from the files in natural order, cover from the folder or the file, library in grid or list with Current / Not started / Completed, search including chapters, player with chapters, speed and skip silence per book, bookmarks, auto rewind, hidden books
- Playlists, from the Queue: smart (podcasts, played state, release date, length, downloaded only, order) and manual (add from the episode menu); play all or add to the queue
- Long-press the app icon: Resume, Queue, favourite radio
- Themed icon on Android 13+
- Statistics in Other: listening time (also with the screen off), this week and month, last 7 days, time saved by speed and silences, by section, most played podcasts
- Podcasting 2.0: hosts and guests, "Support the podcast" links, season names and season dividers in the episode list
- Sleep timer: "End of chapter", and shake the phone to restart the timer (also right after it paused); option in Other → Player
- An episode you interrupt to play another one goes back to the top of the queue
- Search: with an empty search box you see your country's top podcasts, by category
- Other → Downloads → "Downloads with the app closed": opens Autostart (Xiaomi) and the battery settings, so downloads keep going when you swipe the app away
- Google Drive: a spinner shows while syncing (automatic rounds too); turning sync on shows progress until Google answers, and turns back off with the reason if it fails
- Play shows a spinner from the tap until the audio actually starts (episode rows, mini player, player)
- New-episode check can run every 15 or 30 minutes too (Other → Notifications), and skips feeds that haven't changed
- Cleaner status bar icon for playback, downloads and new-episode notifications

## 1.1.2 (2026-12-09)
- Google Drive sync: if Google's sign-in service fails with an internal error, Sintonia tries the classic Google sign-in instead
- Google Drive sync: error messages include Google's full explanation

## 1.1.1 (2026-12-09)
- Asks for the notification permission at the first download, so the progress notification shows on Android 13+
- Google Drive sync: turning it off forgets the Google account, so you can pick a different one when you turn it on again
- Google Drive sync: sign-in errors show Google's real error code instead of a generic "cancelled"

## 1.1.0 (2026-12-08)
- Music section modelled on Auxio: tabs you can hide and reorder, sorting with intelligent sorting, genres,
  fast scroll, shuffle button, the same menu everywhere, "play from…" rule
- Music Favourites grid with folders and sizes
- Real queue: drag to reorder, swipe to remove, shuffle that shows the real order; mini player button
- Album types, artist page by type, multiple artists per song, song properties and share
- Songs without a real album no longer form fake albums ("Music", "Audio"); each finds its own cover
- Tags and covers from MusicBrainz, Deezer and iTunes, even with messy file names
- Playback options: remember shuffle, rewind before skipping back, pause on repeat, play when headphones
  connect, ReplayGain
- Podcast position saved by the playback service: resumes exactly where you stopped
- Bottom bar and More page for each section; long press on Library to switch section
- Optional tips (Play Store) and Ko-fi link (GitHub build)

## 1.0.0
- First release on Google Play (closed testing): podcasts, radio, downloads, player, 5 languages
