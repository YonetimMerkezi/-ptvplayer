// "Yenilikler" kayıtlarının İngilizcesi (anahtar: changelog.js'teki kayıt id'si). Yalnız en yeni kayıtlar çevrilir;
// çevirisi olmayan eski kayıt Türkçe gösterilir. Her kaydın madde sayısı Türkçesiyle aynı olmalı (tests/changelog.test.js denetler).
// Menü adları i18n-en-*.js'teki arayüz çevirileriyle aynı yazılır (Live TV, On TV today, Media center…).
export const CHANGELOG_EN = {
  332: { title: 'Frozen and green channels on TV boxes', items: [
    'The player was reworked for Full HD and Ultra HD channels with sound but a frozen or green picture.',
    'If the decoder stalls, the app tries another way within seconds and remembers the one that works.',
    'On TV, video is shown directly on the video layer.',
    'Down from the top menu now reaches the Update button.',
    'In the TiviMate layout, Right from the categories goes to the channel name.',
  ] },
  331: { title: 'Matches: right time, channel and logo', items: [
    'A match no longer appears twice; matches shown 3 hours early are fixed.',
    'Matches that had no broadcaster now show their channel.',
    'Logos for every professional team in Türkiye, 3rd League included.',
    'If LiveScore is unreachable, cups and European leagues come from Mackolik with live scores.',
    'Match cards use your theme color instead of the green pitch.',
  ] },
  330: { title: 'Changing the theme is fixed', items: [
    'On phones, the app theme page no longer opens behind the settings window.',
  ] },
  329: { title: 'Favorites on the TV home screen, settings in one place', items: [
    'The Android TV home screen now has Favorite movies and Favorite series rows.',
    'The TV asks once before adding a new row; approve it to see the row.',
    'Theme, layout, text, focus color and animation settings are together in “Interface and appearance”.',
    'Settings that were duplicated or had no effect are gone.',
  ] },
  328: { title: 'Smooth menus on TV, favorites by remote', items: [
    'Switching menus and moving focus on TV is faster; On TV today no longer freezes.',
    'Hold OK on a channel, movie or series to add it to favorites.',
    'Movies and Series now have a Favorites row too.',
    'The remote Back key closes the open page; the app asks before exiting.',
    'Live TV, Movies and Series open faster with large lists.',
    'The guide has a new source; missing matches are back in Sports.',
    'If a data source is slow or closed, its backup is tried right away.',
  ] },
  327: { title: 'TiviMate-style Live TV is faster', items: [
    'The guide grid covers 12 hours; opening and switching groups is faster.',
    'Channels load 16 at a time; more are added as you scroll down.',
    'Off-screen channel rows are not drawn; scrolling is smooth.',
  ] },
  326: { title: 'TiviMate style: preview and side menu', items: [
    'Live TV preview works even when "Play preview" is off.',
    'Returning from full screen keeps the channel playing in the top window.',
    'In Standings and other pages, Left at the start of a row opens the side menu.',
  ] },
  325: { title: 'TiviMate style: faster, smoother navigation', items: [
    'Hovering a side menu item opens its section on the right; focus stays in the menu.',
    'In Live TV, resting on a channel opens it in the preview; OK goes full screen.',
    'Menu and category transitions are lighter, smooth on older TV boxes too.',
    'The standings table sits on a solid background and is readable.',
    'In the player match panel, Down now reaches the Standings button.',
  ] },
  324: { title: 'TiviMate-style UI: more readable scale', items: [
    'Text, side menu and categories are larger and easy to read on TV.',
    'In movies and series the backdrop fills the whole screen.',
    'The sports match list sits on a solid background, larger and clearer.',
  ] },
  323: {
    title: 'TiviMate-style interface: remote flow, compact scale, theme support',
    items: [
      'Chosen as a third card in Settings › Interface; content opens full screen',
      'Left: first categories (icon menu), then the labelled menu; content shifts right',
      'Right/OK on a menu item opens its categories; content changes as you move',
      'Live TV: program info left, preview right; Sports: categories and fixtures',
      'Smaller scale, menu+categories at most half the screen; works with all themes',
    ],
  },
  322: {
    title: 'New: TiviMate-style interface',
    items: [
      'Settings › Home screen › Interface: Classic, New or TiviMate style',
      'Left menu; opening it pushes the content right',
      'TV: groups on the left, preview on top, EPG grid below (missing guide filled with short EPG)',
      'Movies/Series: categories on the left, info on top, posters below',
      'During playback OK opens the channel list; on phones the menu is ☰',
    ],
  },
  321: {
    title: 'Matches page: Mackolik is now always tried for leagues LiveScore doesn\'t carry (e.g. Turkish 3rd League)',
    items: [
      'Even when the LiveScore request itself succeeds, Mackolik is now also tried for a league LiveScore has no data for at all',
      'Previously Mackolik was only tried when the LiveScore request failed outright, leaving such matches permanently scoreless in the list',
    ],
  },
  320: {
    title: 'Matches page: score/logo lookup for broadcast-site matches is no longer a single attempt',
    items: [
      'A match whose LiveScore/Mackolik match failed once due to a network error is now retried for 3 hours after kickoff',
      'Previously, after that one failure the match stayed scoreless and logo-less in the list until manually refreshed',
    ],
  },
  319: {
    title: 'Match details: score no longer lost when a found LiveScore match\'s detail request times out',
    items: [
      'When a match is found in the day list but the detail (events/stats) request times out, the day-list score is now shown',
      'E.g. in lower-league matches, even without events or lineups, at least the score and status now appear',
    ],
  },
  318: {
    title: 'Match details: Mackolik tried when LiveScore doesn\'t have a lower-league match either',
    items: [
      'For matches in leagues LiveScore also covers poorly (e.g. Turkish 2nd/3rd League), Mackolik is now tried as a second source',
      'If found there, at least the score and status show instead of "no details available", even without events or lineups',
    ],
  },
  317: {
    title: 'Match details no longer waste time on leagues ESPN doesn\'t track',
    items: [
      'For a league ESPN doesn\'t cover (e.g. Turkish 2nd League) with no LiveScore match found either, the detail screen still queried ESPN, which returned "HTTP 400" or hung until timeout since it doesn\'t know that competition',
      'ESPN is now only tried for its 12 known leagues; otherwise "no details available for this match" shows right away',
    ],
  },
  316: {
    title: 'Match details now also retry the second ESPN address',
    items: [
      'On some networks ESPN\'s first address returned "HTTP 400"; the match list auto-switched to the second address so it looked fine, but match details (events, lineups, stats) still only tried the first and failed',
      'The match detail screen now tries both ESPN addresses in order, same as the list',
    ],
  },
  315: {
    title: 'Focus no longer jitters scrolling down the home page',
    items: [
      'In sections taller than the screen (e.g. "Can\'t decide what to watch?" stacked in portrait), moving the remote down no longer bounces the view down then back up; the focused card stays put',
    ],
  },
  314: {
    title: 'Series episodes no longer miscounted as movies',
    items: [
      'Some providers serve series episodes under /movie/ or /live/ URLs; if the name has episode info like "1. Bölüm" it is now still counted as a series, not shown under "Recently added movies"',
      'Takes effect after refetching the list: Settings > Refresh the source',
    ],
  },
  313: {
    title: 'Match panel: focus no longer lost when data arrives',
    items: [
      "After entering the match panel with the remote, focus used to drop out as soon as stats loaded; it now stays on the same button (close or Standings), including on the 30-second refresh",
    ],
  },
  312: {
    title: 'Remote: down from the top menu now reaches content again',
    items: [
      "After moving from the top menu to the tool buttons (search, mic, sort, remote), the down arrow no longer gets stuck; it now reaches Settings, the update button and every other page's content",
    ],
  },
  311: {
    title: 'Match panel: fixed remote focus and overlap with channel list',
    items: [
      "On TV, opening the match panel now moves remote focus into it (close button, Standings if present); closing it returns focus to the Match button",
      'The channel list no longer overlaps the match panel; opening it now closes the match panel',
    ],
  },
  310: {
    title: 'Remote navigation, lock and Interface settings',
    items: [
      'Locked player: arrows and OK reach the unlock button',
      'Down from the top menu visits the tool buttons first; up from lists visits the hero buttons',
      'Focus outline no longer clipped; hero text readable on light posters',
      'Standings button in match details and player panel',
      'Settings > Interface: layout, hero, focus colour, text size',
    ],
  },
  309: {
    title: 'Match panel: red cards and refresh every 30 seconds',
    items: [
      'Match events now include red cards (second yellows are marked), in the Sports page match details too',
      'The match panel in the player refreshes every 30 seconds and shows the last update time at the bottom. Going from preview to full screen no longer closes it',
    ],
  },
  308: {
    title: 'Player: all buttons visible, match panel scrolls in portrait',
    items: [
      'Player (landscape): every button sits on the bar; only those that do not fit go to “More”. With the match panel open, buttons, title and guide strip stay to the left of the panel instead of underneath it',
      'Player (portrait): the match panel is opaque and scrolls with your finger, so all statistics and events can be read',
    ],
  },
  307: {
    title: 'Match panel: full height and team colours',
    items: ['The match panel in the player uses the full height on the right; statistics and latest events fit without being cut. Each team’s numbers and bars use its own colour; when the colours are too close, two distinct colours are used'],
  },
  306: {
    title: 'Live matches: minute and result no longer stuck',
    items: ['Sports and home: LiveScore matches (EFL Cup, Copa del Rey, Coppa Italia…) now update every minute from the match’s own small scoreboard; even when the large day list cannot be fetched or the match sits in yesterday’s list, minute, score and “FT” stay right'],
  },
  305: {
    title: 'Live stats while watching a match',
    items: [
      'Player: on a match broadcast a “Match” button appears in the toolbar; it opens score, minute, statistics (possession, shots, corners, fouls…) and latest events on the right, updated every minute',
      'The match is known when the channel was opened from the Sports page or the Football row, otherwise from the guide; Back closes the panel first',
    ],
  },
  304: {
    title: 'Live match minute up to date',
    items: [
      'Sports: live minute and score for the Süper Lig, Champions League and major leagues come from a fresh address every minute (the previous source could be up to 8 minutes old and showed 37\' at half-time)',
      'Home Football row: while a match is live, score and minute refresh every minute (LiveScore matches such as the EFL Cup and Copa del Rey included)',
    ],
  },
  303: {
    title: 'Football row: the right channel, no trailer behind',
    items: [
      'Home Football row: the match channel is now confirmed against the guide; when a broadcaster has several channels (S Sport Plus 1, 2…) it no longer guesses and the card opens the Sports page',
      'When the match showcase opens, the film showcase trailer behind it stops instead of playing sound with no picture',
    ],
  },
  302: {
    title: 'Player: “Skip intro” button stays in place',
    items: ['Player: when selected, the “Skip intro” button jumped from the right to the left and the press was lost; it now stays put and skips on the first press'],
  },
  301: {
    title: 'Match theme: stadium backdrop, big crests, Football row',
    items: [
      'Home: new Football row; live and upcoming matches on big team-coloured cards, opening the channel straight from the card when it is in your list',
      'Home (TV): moving to the Football row shows a big match showcase with crests over a stadium photo',
      'Sports page and match details: night stadium backdrop, score card on a pitch, big crests and league logos',
    ],
  },
  300: {
    title: 'Matches: major leagues and tournaments only',
    items: [
      'Sports: all official Turkish matches, the Champions League, Europa and Conference League, the big five leagues and their cups, the top flights of the Netherlands, Portugal, Belgium, Scotland and Saudi Arabia, the World Cup, EURO, Nations League and Copa América are listed',
      'Foreign lower leagues, small national leagues and club matches from other continents no longer appear; a team you follow always shows, whatever its league',
    ],
  },
  299: {
    title: 'Erzurumspor FK crest up to date in the standings too',
    items: [
      'Sports: Erzurumspor FK shows its current crest everywhere, standings included; spellings such as “Erzurum BB”, “Erzurum FK” and “Erzurumspor F.K.” are all recognised and the crest ships inside the app',
    ],
  },
  298: {
    title: 'New match schedule backup, bigger club dictionary',
    items: [
      'Sports: if LiveScore can’t be reached, the server’s match schedule is used next to Mackolik, adding the big European leagues, UEFA and national team matches',
      'The club dictionary now covers about 1,400 clubs (Italian clubs included); club names in different languages are matched in fixtures and channel lookups',
    ],
  },
  297: {
    title: 'No duplicate films, M3U series grouped correctly',
    items: [
      'Today on TV › Movies: a film found both in the guide and in the film schedule is shown once, with the guide’s time and description',
      'Film schedule durations are no longer a fixed 2 hours: the guide’s real end time or the next programme’s start is used',
      'In M3U lists Turkish episode names such as season and episode numbers written in Turkish are grouped as series',
    ],
  },
  296: {
    title: 'Fallbacks for logos and actor photos',
    items: [
      'Channels with no logo, or a logo that fails to load, get their logo from a shared logo database',
      'If a club crest fails to load, a crest from a second source is tried',
      'For actors with no photo, TVmaze and Wikipedia are tried too',
    ],
  },
  295: {
    title: 'Team names match in every language',
    items: [
      'Club dictionary: a club’s Turkish, English and local names (Kizilyildiz, Crvena zvezda, Red Star Belgrade) count as the same team',
      'Fewer duplicate matches across sources; match broadcasts written in Turkish in the guide and followed teams are recognised better',
    ],
  },
  294: {
    title: 'Match channels from two sources',
    items: [
      'For today’s and tomorrow’s matches two schedule sites are merged: a match missing on one comes from the other and channels are combined',
      'The TheSportsDB Turkey broadcast list is added to channel info every day',
      'A guide programme covering the match time on the match’s channel is shown under “In your guide”, even if it is just called “Live match”',
    ],
  },
  293: {
    title: 'Today on TV: better film, series and sports detection',
    items: [
      'Programmes the guide lists without a genre are identified once on the server (TVmaze, Wikidata, Cinemeta); the film and series tabs fill up',
      'The guide now also includes the Digiturk, D-Smart, TV+ and Turksat Kablo schedules',
      'The sports screen’s match list moves match broadcasts listed as “Live match” into the Sports tab',
      'News and game shows are no longer looked up as films; programmes found to be series go to the Series tab',
    ],
  },
  292: {
    title: 'Plots for films in cinemas',
    items: [
      'Plots of films now showing come from the cinema site itself; machine translation is used only when nothing else is found',
      'The info screen also fills in runtime, genre, director and cast from the cinema site',
      'If the list has no plot, the film’s own page is tried, then Turkish Wikipedia',
    ],
  },
  291: {
    title: 'Film schedule is back',
    items: [
      'Today on TV › Movies: the film schedule site changed how it writes times and films could not be read; they are read again',
      'Tomorrow’s films now come from this source too',
    ],
  },
  290: {
    title: 'Full-screen Live TV showcase',
    items: [
      'A few seconds after a channel starts playing in the showcase it goes full screen like trailers: the menu, details and shading fade away',
      'Any key or Back brings the interface back (the channel stays); without input it returns to full screen. Volume keys only change the volume',
    ],
  },
  289: {
    title: 'Channel playback in the showcase and trailer sound',
    items: [
      'On Home and Live TV, resting on a channel starts its stream in the showcase again (the wait timer kept restarting)',
      'On TV a slow-starting trailer no longer falls back to muted for the rest of the session; if it does, only that trailer is muted',
      'If a full-screen trailer is muted, OK turns the sound on; the volume key does too when the device volume changes',
    ],
  },
  288: {
    title: 'Live TV showcase playback and theme background',
    items: [
      'In the Live TV showcase the focused channel now plays behind the whole screen with shaded edges, like trailers in Movies; on some TV boxes it did not start at all, now fixed',
      'On TV the showcase image fades out at its own edges in the top right: the theme background and artwork show in both the new and the classic interface',
      'In the new themes the top menu and category rows are more transparent',
    ],
  },
  287: {
    title: '10 new themes in the theme centre',
    items: [
      'New themes: Aurel, Titania, Noirfilm, Arena, Aurora, Vesta, Orion, Cinema X, Nexus and Lumina',
      'Like Polaris, each has a light and a dark mode: Settings > App theme > Dark mode / Light mode',
      'Each theme has its own background artwork, heading font, button and menu style; the top menu is semi-transparent with rounded corners',
    ],
  },
  286: {
    title: 'New theme: Polaris',
    items: [
      'New theme: Polaris, with northern lights and snowy mountain artwork and a teal accent',
      'Polaris has a light and a dark mode: Settings > App theme > Dark mode / Light mode',
    ],
  },
  285: {
    title: 'Longer plot in the TV showcase',
    items: [
      'The TV showcase plot shows up to 3 lines on Movies and Series and 2 lines on Home',
    ],
  },
  284: {
    title: 'Sports crest, movie details and pick section',
    items: [
      'On movie and series details the image covers the right side from top to bottom; the lower right is no longer empty and dark',
      'On phones the pick section keeps its title, genres and movies inside the frame; nothing spills over on the right',
      'Sports: Erzurumspor FK shows its current name and crest everywhere and matches "Erzurum BB" in the standings',
    ],
  },
  283: {
    title: 'TV: menu icons and trailer sound',
    items: [
      'Right on the last top menu item moves to the mic, search, remote and notification icons; left on the first icon returns to the menu',
      'On Home, moving down a row also shows the title of the row below',
      'A trailer that starts muted is unmuted with the remote volume +/- keys (showcase and movie/series details)',
    ],
  },
  282: {
    title: 'Showcase autoplay starts later',
    items: [
      'On Home, Live TV, Movies and Series, resting on an item starts the channel after 2 s and the trailer after 3 s, so browsing stays smooth',
      'Change it in Settings › General › Live TV › Autoplay delay: Short, Medium, Long, Very long',
      'The top menu stays in the same place and size on every page with all items visible; the bar and home icons sit below it',
      'The TV showcase is shorter: the next row title shows below each row and the pick section fits whole',
    ],
  },
  281: {
    title: 'TV: top menu and page layout',
    items: [
      'Top menu shows icons above short labels, all on screen; logo on the left of home',
      'Focus starts in the menu; Back from the content jumps to the menu',
      'TV Guide and On TV Today are compact with more room for the schedule; media center is no longer cut off',
      'Movie details show suggestions full width at the bottom',
    ],
  },
  280: {
    title: 'No double reminders for the same match',
    items: [
      'Reminders set for the same match from the fixtures and from the TV guide become one plan, even when the team names are spelled differently; league info stays, the channel is added and opens on tap',
      'At the same kick-off time, if one team matches, it counts as the same match even when the opponent is spelled differently; reminders already set twice are merged too',
    ],
  },
  279: {
    title: 'Connection status and remote list removal',
    items: [
      'Settings › Sources shows the list’s connection status (e.g. 2/2 in use) and warns when the limit is full. When a stream won’t open, the player also tells you if the limit is full',
      'Admin panel › Devices › Withdraw list from devices: the list is removed from every device except the ones you choose, whether it was sent from a phone or typed in; if it is playing, the stream closes',
      'TVs you sent lists to are listed in the panel and can be blocked with one tap; a blocked device loses all its internet lists. Changes apply within half an hour while the app is open, or when it next opens',
    ],
  },
  278: {
    title: 'Menu on top, new showcase',
    items: [
      'On landscape screens (TV, tablet) the menu moved from the left to the top: a centered pill in the same row as the source name and sort/search buttons; every item is labeled and the menu scrolls sideways when it doesn’t fit; the home page icons sit in the same row',
      'With the remote, Up at the top of the content goes to the menu, ◀▶ moves along it, Down returns to where you were',
      'In the showcase and movie details the image sits on the right and fades into the background to the left; details read clearly on the left',
    ],
  },
  277: {
    title: 'webOS: shelf showcase',
    items: [
      'The grid view of Movies and Series is now a shelf showcase: the focused title’s details on top, horizontal shelves below (Continue watching, Favorites, categories)',
      '◀▶ moves along a shelf, ▲▼ between shelves; only the shelves and posters on screen are drawn, and categories load as they come near',
      'In movie and series details the image sits on the right and fades to the left',
    ],
  },
  276: {
    title: 'webOS: smooth category browsing',
    items: ['In list view, moving between categories no longer reloads the content on the right at every step; it opens once focus rests on a category, and background preloading waits while you move'],
  },
  275: {
    title: 'webOS: automatic recovery for channels that won’t play',
    items: ['If a channel’s picture can’t be decoded, the other format (HLS ↔ MPEG-TS) and then the channel’s other versions (HD/SD; HEVC/4K last) are tried automatically; what works is remembered for that channel'],
  },
  274: {
    title: 'Media center: phone files on the TV',
    items: ['Play videos and music from your phone on Android TV with “Play on TV” in the player: nothing is copied, it streams from the phone over the same Wi‑Fi (keep the phone on)'],
  },
  273: {
    title: 'Sync with TV: network shares',
    items: ['Network shares added to the media center (WebDAV, SMB, DLNA) sync between phone and Android TV; the phone’s own folders don’t sync (the files live on the phone)'],
  },
  272: {
    title: 'Media center: new photo viewer',
    items: [
      'Zoom and switch photos with gestures: pinch to zoom in and out, double-tap to zoom, drag while zoomed, swipe for previous/next',
      'Rotate photos and choose screen rotation (auto, landscape, portrait); photos refit when the phone turns',
      'New tools: Info (resolution, size, date taken, camera and shot settings), Share, Open in another app, Set as wallpaper, slide duration and a thumbnail strip',
    ],
  },
  271: {
    title: 'Picture is back in multi-view',
    items: ['Fixed multi-view playing sound with no picture: a music player style was painting an opaque background over the tiles'],
  },
  270: {
    title: 'Trailers: series and the latest trailer',
    items: [
      'Series show their latest episode trailer (for example “Episode 45 Trailer”); series episodes in the movie list are searched as series too',
      'Episode, season, air date and prefixes like “TR ⇛” are dropped from the search; episode trailers YouTube finds are no longer filtered out',
    ],
  },
  269: {
    title: 'Home: new pick cards',
    items: ['“Can’t decide what to watch?” picks sit in glowing frames in their rank colour: a poster-tall rank number slides behind the poster, with a Play button beside it (landscape and portrait)'],
  },
  268: {
    title: 'webOS: all player buttons visible',
    items: ['All buttons on the player bar are visible; only the ones that don’t fit (for example with a side panel open) move to the More button'],
  },
  267: {
    title: 'webOS: in-file subtitles, auto subtitles',
    items: [
      '“Read in-file subtitles” in the Subtitles menu: the movie reopens for a few seconds and the subtitles inside it are listed to pick from',
      'Auto subtitles (Settings › Player): if the audio is not in your language, audio or subtitles in that language turn on by themselves; first the ones inside the file, otherwise subtitles found online',
      'Audio and subtitle language can be chosen; it comes first in subtitle search',
    ],
  },
  266: {
    title: 'webOS: subtitle list scrolls',
    items: ['Selection panels in the player (the subtitle list too) scroll down when their rows don’t fit; a thin line at the edge shows there are more rows'],
  },
  265: {
    title: 'webOS: subtitles match the audio better, subtitle check',
    items: [
      'Subtitles made at the movie’s frame rate come first in the list, marked ✓; each row shows the release the subtitle was made for',
      'Picking a subtitle made at a different frame rate adjusts its speed automatically, so it no longer drifts as the movie goes on',
      'When a movie or episode starts, the error log notes what the provider offers for subtitles (fields, HLS subtitles, embedded tracks, frame rate)',
    ],
  },
  264: {
    title: 'webOS: logo, date and time, clearer cards, folders',
    items: [
      'The logo now sits before the app name at the top left; the home screen shows the date and time in the middle',
      'In vivid themes, cards, panels and buttons use a dark shade of the background, so they no longer fade into it',
      'A Folders button above the categories: new folder, rename, delete',
      '“Add to / remove from folder” above the content: puts the selected channel or title into a folder, or takes it out',
    ],
  },
  263: {
    title: 'webOS: home tiles fixed',
    items: ['The icon and name on home tiles sit in the middle again; in the previous version they slid to the edges and “Settings” overflowed'],
  },
  262: {
    title: 'webOS: sorting and view buttons, bigger top menu',
    items: [
      'Live TV, Movies and Series have category order, List / Grid view and Sort buttons at the top',
      'Categories can be moved by hand with the arrow keys, or ordered by name or by the provider',
      'Channels can also be sorted by newly added',
      'Top menu tabs are bigger; the Zevora button on the left goes to Home',
    ],
  },
  261: {
    title: 'webOS: new Settings layout',
    items: [
      'Settings in 6 sections: Lists, View, Player, Streaming and network, Remote, Help',
      'Sections on the left, a few rows of that section on the right; no scrolling, the description sits under the panel',
      'On/Off settings show as switches; rows that open another screen have a › mark',
      'Remote keys sit in one table in the Remote section: ◀▶ picks a cell, OK sets the next action',
    ],
  },
  260: {
    title: 'webOS: Lists button, remote keys fix',
    items: [
      'A Lists button in the top bar: switching, adding and removing lists is one press away',
      'Rows on the Remote keys page show at full width; a text field left behind no longer swallows the Back key',
      'On older TVs the list cache was never saved; fixed, so lists appear right away on the next start',
      'Only today’s programmes are decoded in a channel’s schedule, so Live TV freezes less',
    ],
  },
  259: {
    title: 'webOS: clearer focus, faster guide',
    items: [
      'The focused row, card or tab sits in a bright semi-transparent box',
      'The open category, channel and section are marked with coloured text and a thin bar, without a box',
      'Channel programme info loads with more requests at once, starting from the focused channel',
      'The schedule panel shows what it already has right away; loaded info is kept until the programme ends',
    ],
  },
  258: {
    title: 'webOS: a new home layout',
    items: [
      'Large Live TV, Movies and Series tiles at the top',
      'Guide, Favorites and Settings fill the row below',
      'Continue watching at the bottom: live TV, movies and series together',
      'The home screen fills the screen without scrolling',
    ],
  },
  257: {
    title: 'webOS: a simpler, softer look',
    items: [
      'Sports and In cinemas are gone; only subtitles (and trailers on request) come from outside',
      'Soft, semi-transparent surfaces that blend with the background instead of sharp frames',
      'Back on a section screen first goes to the top menu; tabs open with OK',
      'Movies and Series open on their categories first; the chosen category opens as a showcase',
      'Live TV: the channel’s full schedule for today on the right',
    ],
  },
  256: {
    title: 'webOS: a new, simpler layout',
    items: [
      'The left menu is gone; sections are tabs at the top, centred on screen',
      'Search, Remote and Settings sit in the top right corner on every screen',
      'Home: one row of section tiles, plus Continue watching and Favorite channels',
      'Live TV rows show what is on now and its progress',
      'Movies and Series: category chips; the selected title’s poster fills the background',
    ],
  },
  255: {
    title: 'A new player for music and radio',
    items: [
      'Radio and music open in a music player instead of video controls: moving colors, large cover',
      'Swipe for next/previous, up for the list; drag songs to reorder, swipe left to remove',
      'Radio shows the song now playing; the mini player gains a progress bar and cover',
      'Radio and music joined the Media center: Listen, Watch, Photos, Folders',
      'webOS: radio channels from your list play on a radio screen',
    ],
  },
  254: {
    title: 'Player buttons no longer scroll sideways',
    items: [
      'Common player buttons are small icons on one row; the rest are under More (⋯)',
      'Portrait: 6 equal buttons under the video (live: Channels, Subtitles, Sync, Record, Settings)',
      'Audio sync (+55 ms), recording and sleep timer show their value on the bar',
      'Android TV and webOS: More opens with the remote, ▲▼ choose, Back closes',
      'webOS: the channel key closes More and zaps; the pointer highlights its rows',
    ],
  },
  253: {
    title: 'Home showcase: Info and Play open the right movie',
    items: [
      'Info and Play in the showcase at the top of Home opened an empty cinema page instead of the movie from your list; they now open the movie shown',
      'Plots and wide images of showcase movies load again',
    ],
  },
  252: {
    title: 'Sports: full 1. Lig table',
    items: [
      'The Türkiye 1. Lig table now shows every team in the league, not just the top 5 (Android, Android TV and webOS)',
    ],
  },
  251: {
    title: 'Parts that depend on outside sites no longer hold up the app',
    items: [
      '"Now in cinemas" and the radio row open at once from the saved list; cinema sites and the radio directory refresh in the background after your list loads',
      'On TV today no longer revisits the movie and series schedule sites on every visit: movies are kept for 1 hour, series for 3 hours',
      'Update and membership checks no longer compete with your list at startup; an unreachable site is not retried every time you return home',
      'webOS: logo servers that do not respond are not contacted again; an old cinema list shows at once while the new one loads in the background',
    ],
  },
  250: {
    title: 'webOS: visual effects that caused lag removed',
    items: [
      'webOS: focused cards and posters no longer grow; focus is shown with a sharp frame, so large parts of the screen are not redrawn at every step',
      'webOS: gradient row highlights, faded posters, the sliding strip animation and blurred shadows are gone',
      'webOS: the background gradient of colourful themes sits in a fixed layer drawn once; the category panel is a solid colour',
    ],
  },
  249: {
    title: 'On TV today: news channels no longer appear under Movies',
    items: [
      'Programmes on news and business channels (e.g. "Kontra" on Haber Global) no longer show up under Movies, Series or Sports',
    ],
  },
  248: {
    title: 'webOS: smoother navigation',
    items: [
      'webOS: holding an arrow key no longer queues up steps; focus moves without stuttering and stops as soon as you let go',
      'webOS: while moving quickly through Movies and Series, the background image waits until you stop instead of changing at every step',
    ],
  },
  247: {
    title: 'On TV today and the guide open faster',
    items: [
      'On TV today opens about 3x faster with a large guide; programme types are worked out once and kept',
      'Rows outside the screen are not drawn in the guide and On TV today; finding the broadcast channel of matches is faster too',
      'Android TV home: focusing a "Now in theaters" card shows that film in the showcase and closes the live preview',
      'webOS: the app tile in the launcher has the same colour as the icon',
    ],
  },
  246: {
    title: 'Player windows and undecodable audio',
    items: [
      'In the player, the Info, Channels, Audio sync and Settings windows close when you tap outside them',
      'Tapping "Audio not supported" opens the Audio tab, where the software audio decoder can be switched on with one tap (AC3, E-AC3, DTS)',
    ],
  },
  245: {
    title: 'Player updated',
    items: [
      'Android: the player library (Media3) was updated from 1.3.1 to 1.9.0, with live streaming, decoder and stability fixes',
      'The software audio decoder used for AC3/DTS sound was upgraded to the same version',
    ],
  },
  244: {
    title: 'Faster and smoother',
    items: [
      'Android: the app is now an optimised (release) build; the player uses less CPU',
      'Faster start-up with large lists: film suggestion and genre work is no longer redone at every start',
      'The screen no longer freezes for long while a list is added or refreshed',
      'Removed the half-hourly "Loading data into memory" notice and its stutter',
    ],
  },
  243: {
    title: 'Standings fit a phone in portrait',
    items: [
      'On an Android phone held upright, the standings table now fits the screen; no more sideways scrolling to see the points column. Long team names wrap onto two lines and the number columns get narrower on tight screens.',
    ],
  },
  242: {
    title: 'Finer audio sync',
    items: [
      'Android: the audio sync window is small and semi-transparent, so you can adjust while watching the picture',
      'Android: audio sync now adjusts in 1 ms steps; the quick buttons are ±1, ±5 and ±25 ms. Delaying (+) and advancing (−) the sound have the same precision',
      'webOS: ◀▶ moves 1 ms at a time; holding the key grows the step to 5, 25 and 50 ms. webOS can only delay the sound',
      'Android: the audio sync sheet shows the real state of the audio path; the delay now also applies when the decoder outputs something other than 16-bit audio (float, 24-bit)',
    ],
  },
  241: {
    title: 'Sports: inconsistent name, logo and broadcaster fixed for matches like AEK–Galatasaray',
    items: [
      'A match written differently by two sources (e.g. "AEK Athens" and "AEK") is now treated as one: the day list no longer says "No broadcast" and the league view no longer shows a logo-less short name; both screens show the same full name, logo and broadcaster (TRT 1).',
    ],
  },
  240: {
    title: 'Turkish and original titles on the actor page',
    items: [
      'Film and series cards on the actor page now show the Turkish (original) title with the English title in small text below; the Info screen heading uses it too. Titles without a known Turkish name stay in English.',
    ],
  },
  239: {
    title: 'Search: actors in the All tab',
    items: [
      'Typing an actor or director name in the All tab of Search now lists the people in an "Actors and directors" section above the channel, movie and series results; no need to switch to the Actor tab. "Show all" opens the Actor tab for more.',
    ],
  },
  238: {
    title: 'webOS: no more overlap or black list, focus changes instantly',
    items: [
      'On Live TV the channel list slides right when the category panel opens instead of overlapping; on Movies and Series the panel matches the screen color instead of black.',
      'Focus transitions, blurred shadows and background fades are gone; moving to the left menu and between pages lags less.',
    ],
  },
  237: {
    title: 'webOS: borderless open-list design and snappier focus',
    items: [
      'On Live TV, Movies, Series, Guide, Sports and Search the category panel, channel list, tabs and info panel have no fill or border: the selected item shows a soft fading glow, and the selected category and tab use the accent color.',
      'The endlessly pulsing glow on the focused item is gone and lists update only two rows per key press; remote focus moves much faster.',
    ],
  },
  236: {
    title: 'Home showcase scrolls with the page on phones, trailer starts by hand',
    items: [
      'On a portrait phone the showcase scrolls with the page; the trailer stops once it leaves the screen.',
      'The home showcase trailer no longer starts by itself; open it with the “Trailer” button.',
    ],
  },
  235: {
    title: 'New “Other” button on phones in the new interface',
    items: [
      'The bottom bar now has “Other”: TV Guide, On TV today, Sports, Radio, Multi-screen, Recordings, Downloads, Media center and Search open from there.',
    ],
  },
  234: {
    title: 'Own goals and the running score fixed in match details',
    items: [
      'An own goal now appears in the column of the team that got the goal and the score counts for that team; later goals show the correct score too.',
    ],
  },
  233: {
    title: 'New Sort page: move categories, sort content per category',
    items: [
      'Sort is now an icon in the top bar of Live TV, Movies and Series, in the same place on TV and phone; it no longer covers the showcase.',
      'Tapping it lists all categories to move up or down. Tap a category for its move buttons and how its content is sorted.',
      'Picking “Sort automatically” clears your custom order, so the automatic order now really applies.',
    ],
  },
  232: {
    title: 'Sort button no longer covers the stream window on TV',
    items: [
      'In TV mode the Sort button on the Live TV, Movies and Series pages no longer sits in the top-right corner of the showcase over the stream (preview) window; it now sits just below the showcase, on the right, level with the first row’s title.',
    ],
  },
  231: {
    title: 'New UI by default; Sort button on TV; Now in theaters',
    items: [
      'The new UI (icon menu on the left, showcase home page and rows) is now on by default, and the Movies and Series screen starts in the showcase rows view. If you already changed this setting yourself, your choice is kept; the classic layout can be selected in Settings → General settings.',
      'In TV mode the category Sort button now shows on the Live TV, Movies and Series pages; use it to sort the categories and the items inside a category.',
      'The “Movies in theaters” section is now called “Now in theaters”, with a note under the row and on the page that these movies may not be in the app.',
    ],
  },
  230: {
    title: 'Live TV showcase and side menu blend into the background',
    items: [
      'The channel info panel in the Live TV showcase no longer has a fill that differs from the background; the thin frame around the stream (preview) window is gone and its corners are rounded (on native Android the picture itself is cut with rounded corners). The LIVE and programme badges are fully rounded.',
      'The side menu (Android and LG webOS) now has the same colour as the background: no dark strip and no edge line. When the menu opens it still shows as a filled panel so the labels stay readable.',
    ],
  },
  229: {
    title: 'Borderless panels',
    items: [
      'Home rows, cards, category boxes, lists and buttons now show as filled panels without a thin outline. Selected, focused and warning states are still marked with a coloured frame as before; text input fields keep their edge.',
    ],
  },
  228: {
    title: 'Sports: results of finished matches come through',
    items: [
      'A finished match sometimes stayed on its kick-off time (e.g. “16:00”) instead of a score: when a team name is spelled differently by the sources (Amed SFK / Amedspor) the match was counted twice and the copy with the score was hidden. Copies of a match with similar team names at the same kick-off time (same team playing) now count as one for every match, not just this one, and the weekly list shows the row that has the score.',
      'For matches that should have started but still show as “not started”, the result source now refreshes by itself while the Sports page is open or when you reopen it.',
    ],
  },
  227: {
    title: 'Sports: broadcast channels are found faster',
    items: [
      'The channels that will show a match on the Sports page now appear much sooner: a broadcast source that does not answer is no longer waited for, the next source steps in right away, the days of the week load together, and matching channels in large lists is noticeably faster.',
      'The glow around the item selected with the remote was toned down a little.',
    ],
  },
  226: {
    title: 'Player lock and aspect ratio fixed',
    items: [
      'While the player is locked, the “Locked · Tap to unlock” label no longer sits in the middle of the picture all the time: it fades after a few seconds and returns when you touch the screen; tapping the label unlocks.',
      'The picture size you choose (Fit, Zoom, Fill) now stays in effect for every stream until you change it. It used to fall back on the first stream after opening the app and when switching channel or episode inside the player.',
    ],
  },
  225: {
    title: 'Home header simplified: logo instead of the name',
    items: [
      'The app name at the top of the home screen is replaced by the logo, which takes on the color of your chosen theme. The clock and date moved next to it, so the source name, connection status and buttons now fit without being cut off; Pro members see a gold “★ PRO” badge under the logo',
    ],
  },
  224: {
    title: 'New name and logo: Zevora IPTV',
    items: [
      'The app is now called “Zevora IPTV”, with a new logo and icon on Android, Android TV and LG webOS. Your sources, favorites and settings stay as they are; backups are now saved to Downloads/Zevora IPTV',
    ],
  },
  223: {
    title: 'Subtitles: forced subtitles are kept',
    items: [
      'When full Turkish subtitles are turned off on a Turkish dub, forced subtitle tracks such as “Turkish [Forced]” (which only translate foreign speech and on-screen text) are left on; when Turkish subtitles are turned on, the full subtitle is preferred over the forced one',
    ],
  },
  222: {
    title: 'No Turkish subtitles on Turkish-dubbed movies',
    items: [
      'With “Turn on subtitles only if my preferred audio is missing” on, subtitles in the playing audio’s language (for example a Turkish dub) no longer turn on, and a subtitle that came on by itself in the file or player is turned off. Subtitles in other languages, such as for foreign-language scenes, are left alone',
    ],
  },
  221: {
    title: 'Android TV: you choose the movies row',
    items: [
      'Settings > Home screen > “TV home screen movies row” (shown on TV only): Automatic, newest movies overall, don’t show, or any movie category from your list. Automatic uses your provider’s category such as “Vizyon Filmleri” (in theaters) if there is one, otherwise the newest movies; picking a category names the row after it',
      'Movie and series rows are ordered newest added first; in lists without dates (M3U), items at the end of the list count as newest',
    ],
  },
  220: {
    title: 'Android TV home rows: more cards, approval for the movies row',
    items: [
      'The Newly added movies, Newly added series and Favorite channels rows on the Android TV home screen now show up to 30 cards instead of 12',
      'The “Newly added movies” row did not show because approval was never requested for it; it now asks for approval like the other rows and is added once approved',
    ],
  },
  219: {
    title: 'Our own rows on the Android TV home screen',
    items: [
      'The Android TV home screen (for example on a Mi Stick) now shows “Newly added movies”, “Newly added series” and “Favorite channels” rows; selecting a card opens the movie or series page, and a channel starts playing',
      'On first launch Android may ask you to approve adding the new rows to the home screen; once approved they update automatically with your list. You arrange the row order on the home screen yourself; in kids mode the rows are emptied',
    ],
  },
  218: {
    title: 'Showcase: only the poster stays when a movie has no trailer',
    items: [
      'On the home screen, when focus is on a movie whose trailer cannot be found (for example the “Can’t decide what to watch?” picks), the showcase no longer jumps to the first movies in the list and plays their trailers; only the focused movie’s poster stays',
      'On TV, the “Trailer playing” notice no longer appears before the trailer goes full screen',
    ],
  },
  217: {
    title: 'On TV today: genre buttons fixed',
    items: [
      'On phones, the Sports, Movies and Series buttons at the top of the On TV today screen stretched to the full screen height and pushed the program list down; they are now the right size and the list shows right away',
    ],
  },
  216: {
    title: 'Automatic error checks and English release notes',
    items: [
      'Crash-causing mistakes such as undefined variables are now checked automatically on every build',
      'The What’s new window and the update note show in English when the app language is English (the latest 20 notes are translated, older ones stay Turkish)',
      'Unused old code was cleaned up; nothing visible changes on screen',
    ],
  },
  215: {
    title: 'General sweep: bug fixes',
    items: [
      'A series schedule row with no end time could break the “now” marker and the reminder; fixed',
      'Fixed a silent error on the movie page when the content-advisory source could not be reached',
      'When the TV guide (EPG) cannot be loaded, the reason now shows in the status line, and the refresh button no longer gets stuck',
      'More than twenty strings that were missing from English (main search box, Sports tabs, etc.) are now translated',
    ],
  },
  214: {
    title: 'Red edges while a trailer plays are gone',
    items: [
      'On a phone in portrait, the red bands at both screen edges while a trailer played on the showcase are gone',
      'The same bug could also distort the text size and the small dots on the page while a trailer played; that is fixed too',
    ],
  },
  213: {
    title: 'Sports panel, update and sorting fixes',
    items: [
      'Sports: in the match details on the right, Up/Down now move inside the panel and scroll long content instead of jumping left to the match list',
      'Update page: once the download finishes, the “Start install” button is no longer hidden under the left menu, and focus stays on the button',
      'When the home page opens, focus goes to the showcase or the first card instead of the mic/search icons',
      'Sort: the box on the showcase sorts categories or the items inside a category; a “Year” sort was added for movies and series',
    ],
  },
  212: {
    title: 'On TV today added to the left menu',
    items: [
      'The left menu now has On TV today under TV Guide; it also shows in kids mode',
      'While On TV today is open it is marked as the current section in the menu, and going back with the Left key keeps focus on the same item',
    ],
  },
  211: {
    title: 'Sports: focus, tabs and match details',
    items: [
      'Focus starts on the first match when you open Sports',
      'In the right panel tabs (Score, Events, Lineup, Statistics, Standings), Left/Right move between tabs; only from the first tab does Left return to the match list',
      'Match details were redesigned: compact score card, tidier sections, two columns on wide screens',
      'Home-team events showed with extra spacing in the details; fixed',
    ],
  },
  210: {
    title: 'Trailer, menu and page entry fixes',
    items: [
      'Trailer sound is tied to the volume key: if it starts muted, Volume +/− turns the sound on at the current level',
      'Back, Play/Pause or Stop closes the trailer; on a full-page trailer, Back no longer goes back a page',
      'After opening TV Guide, Sports or Radio from the menu and returning with the Left key, focus lands on the item you opened',
      'Names in the bottom row of the Radio page are no longer cut off',
      'When you enter a page, focus lands on the first item, or on the Play button on a movie/series page',
    ],
  },
  209: {
    title: 'Channel broadcast on the home page showcase',
    items: [
      'On the home page, when focus moves to a channel in the Live TV row, the showcase shows that channel’s broadcast and the current program; the movie trailer stops',
      'Going back to movies closes the channel broadcast and the showcase shows the movie again; while you stay on a channel, the showcase does not switch to a movie by itself',
    ],
  },
  208: {
    title: 'On TV today was renewed',
    items: [
      'Genre, day and time slot (Now · Afternoon · Evening · Night) are in chip strips at a glance; the large showcase on top is gone, leaving more room for the list',
      'Programs are split into slots with compact rows: time, channel logo, program name and a progress bar for those on air',
      'Right panel: description and duration of the selected program, Watch / Remind / options buttons, and what is airing on other channels at the same time; on narrow screens, tapping a row opens it from the bottom instead of a panel',
    ],
  },
  207: {
    title: 'The Sports page was renewed',
    items: [
      'Day selection is a single pill strip (Yesterday · Today · Tomorrow · Date), league chips are on one row; they take no space at the top, and there is a new “Live” chip',
      'Matches are compact rows with the two teams stacked, the score and the broadcast channel; leagues are separated as section headings',
      'Right panel: standings when a league is selected; score, broadcast, events, lineup and statistics when you tap a match; on narrow screens a Standings button replaces the panel',
    ],
  },
  206: {
    title: 'Channel broadcast on the Live TV showcase, more readable box names',
    items: [
      'On the Live TV showcase (TV mode), the focused channel’s broadcast plays in the window on the right; OK or a tap makes it full screen without interrupting it (Settings → Preview playback)',
      'The trailer area above the showcase is back in TV mode on a landscape phone',
      'Posters in movie, series and channel boxes got a bit bigger and the name text smaller; channel names show on up to two lines without being cut off',
    ],
  },
  205: {
    title: 'Remote navigation in the left menu fixed',
    items: [
      'When you pick a section from the menu, the menu shrinks to the icon strip and focus moves into the page on the right',
      'From the leftmost item on a page, Left goes to the menu on every page (Sports, Media center, Radio, TV Guide, On TV today, Movies in theaters, Live TV)',
      'Right/Left no longer jump to the row below or above; at the end of a row focus stays put, and you move between rows with Up/Down',
    ],
  },
  204: {
    title: 'Pages leave room for rows on a landscape phone',
    items: [
      'When the phone is turned sideways, posters and boxes got smaller; several rows are visible on every page',
      'On Sports, Media center, TV Guide, Radio and On TV today, the top bar, search and chips were tightened; the showcase hides on a short screen so the items below are visible',
      'The TV and portrait phone layouts did not change',
    ],
  },
  203: {
    title: 'New interface: TV Guide and Settings in the same style',
    items: [
      'In TV Guide, categories are in a grid like the showcase boxes; far more categories fit at a glance on TV, and you can move in every direction with the remote. The timeline stayed the same',
      'In Settings, section headings look the same as the row headings on other pages',
      'You can still pick the old interface with the Settings › General settings › New interface switch',
    ],
  },
  202: {
    title: 'New interface: every page in the showcase layout',
    items: [
      'On TV today, Sports, Media center, Favorites and Movies in theaters now share the same style: a showcase of the focused item on top (program, match, file or movie), with horizontally scrolling rows below. Box size is adjusted to the screen on every page; texts and the focus ring do not overflow',
      'On TV today is split into time slots (on air now, morning, afternoon, evening, night); Sports opens with league and day rows, and Media center with folder/video/photo rows',
      'Movies in theaters: movies you already have come first and open right away with “Play”; tapping the others shows the trailer and info. On a landscape phone, rows use the full height instead of the showcase',
      'You can still pick the old interface with the Settings › General settings › New interface switch',
    ],
  },
  201: {
    title: 'New interface: Live TV and Radio showcase rows',
    items: [
      'Live TV works like movies now: a showcase of the focused channel on top (logo, category, the program on now and its progress), with horizontally scrolling channel rows by category below. The preview panel on the left does not exist in the new interface; OK opens the channel full screen',
      'The top rows are “Favorites” and “Recently watched”; a long press (the menu key on the remote) opens the favorite, program guide, channel info and folder menu',
      'The Radio & Music page has the same layout: a showcase of the focused radio on top, genre rows below. “See all” and search open a plain list; Back returns to the rows first',
      'You can still pick the old interface with the Settings › General settings › New interface switch',
    ],
  },
  200: {
    title: 'New interface: the menu is an icon strip on every page',
    items: [
      'The left menu stays as a narrow icon strip on every page; sub-pages such as On TV today, Sports and Media center also start to the right of the strip',
      'On hover, or when focused with the Left key on the remote, it expands over the showcase and page with labels without pushing the content. When entering with the remote, focus starts on your current section',
      'All 11 items fit without being cut off on a landscape phone too; a wave icon appears on the strip for playing music or radio',
      'The “Collapse” button from the previous version is gone: the strip is the only behavior',
    ],
  },
  199: {
    title: 'New interface: menu fixed, home page customizable',
    items: [
      'The left menu now fits the screen: on TV, Live TV and Settings were cut off and only the icon showed. Labels are always shown, items are separated into three groups by lines; the selected section is marked with a stripe in the theme color, and the menu takes its color from the theme',
      'The “Collapse” button at the bottom of the menu turns it into an icon strip (it expands on hover or when focused with the remote). On the landscape screen of phones and tablets it starts collapsed',
      'General settings › Home screen › “Hide the menu on the home page”: on TV the menu is not shown on the home page and the showcase stays full width. You enter the menu with the Left key; on other pages the menu is always visible',
      'Section order now also arranges the home page rows of the new interface (Continue where you left off, Live TV, Recently added, Movies in theaters, Can’t decide what to watch?, Radio)',
      'In the Live TV row, favorite channels come first, then recently watched ones',
      'When the remote is untouched, the showcase moves to the next title every 8 seconds; the page dots below show where you are. It does not rotate while a trailer plays or a window is open',
      'While music or radio plays, a “now playing” box appears under the menu; pressing its name opens the player, and its button pauses',
    ],
  },
  198: {
    title: 'New interface: left menu and showcase home page (optional)',
    items: [
      'Turned on and off with Settings › General settings › Home screen › “New interface” (Pro, like the showcase rows; off by default)',
      'On a landscape screen (TV, tablet) there is an icon menu on the left: it expands with labels on hover or when focused with the remote. Radio and Media center are in the menu too. On a phone in portrait, the bottom tabs stay',
      'The home page has a showcase: the focused title on top, horizontally scrolling rows below: Continue where you left off, Live TV, Recently added movies, Recently added series, Movies in theaters, Surprise me / Can’t decide what to watch, Radio. Each row has up to 12 boxes and a “See all” at the end',
    ],
  },
  197: {
    title: 'Remote from the phone: QR pairing fixed',
    items: [
      'On TV sticks (Fire TV etc.) the QR code could carry the wrong network address and “Could not reach the TV” appeared; the QR now carries several of the TV’s addresses and the phone picks the one that answers',
      'The TV puts its Wi‑Fi/Ethernet address first; virtual addresses such as Wi‑Fi Direct and VPN are skipped',
    ],
  },
  196: {
    title: 'Grid / List preference is kept, list view fixed',
    items: [
      'The Grid/List preference for the category list and for the inside of a category in movies and series is now stored separately: changing the view inside a category no longer changes the category list when you go back',
      'In list view the focus ring is drawn inside the row and is not clipped; the TV showcase shows the focused title on list rows too',
      'The opaque background of list rows is gone: the TV showcase image shows through, and the text stays readable',
    ],
  },
  195: {
    title: 'Actor search and voice search on the home screen',
    items: [
      'A new Actor tab on the search page: type an actor or director name and a list with photos appears; picking one opens their titles (the ones you have open with Play)',
      'A Voice search button on top of the home screen: tapping it opens the search page and speech recognition starts right away',
    ],
  },
};

// Dile göre kayıt: İngilizce seçiliyse ve çevirisi varsa İngilizcesi, yoksa Türkçe kayıt aynen.
export function localizedEntry(entry, lang) {
  const en = lang === 'en' && entry ? CHANGELOG_EN[entry.id] : null;
  return en && en.items.length === entry.items.length ? { ...entry, title: en.title, items: en.items } : entry;
}

// Güncelleme penceresindeki kısa not (latestNotes ile aynı biçim ve sınır) İngilizce; çevirisi yoksa boş (istemci Türkçe notu gösterir).
export function latestNotesEn(list) {
  const e = list && list[0];
  const en = e && CHANGELOG_EN[e.id];
  return en && en.items.length === e.items.length ? en.items.map((x) => '• ' + x).join('\n').slice(0, 480) : '';
}
