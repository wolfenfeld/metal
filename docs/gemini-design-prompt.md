Design the interface for "Metal", a private web app where a small group of friends keeps a shared library of heavy metal songs. Each song links to its YouTube video. The app already works; I need its visual design. It is used mostly on phones, often in a dark room with music playing.

THEME
Heavy metal, taken seriously: skulls, horns, bones, forged iron, rivets, chains, candle smoke, worn tour posters, engraved album art. It should feel like a hand-inked 1980s record sleeve, not a Halloween party or a generic dark dashboard. Dark only. Start from near-black, bone white and one blood red, and improve on that if you have a stronger idea. Avoid neon, purple gradients, glassmorphism, rounded pill cards and emoji.

SIGNATURE ELEMENTS
1. A "METAL" wordmark in a jagged, hand-cut style that stays readable.
2. An original horned skull emblem, drawn as inline SVG. It must read clearly at 24px (app icon, favorite button) and look detailed at 200px (login page). Give me both versions.
3. The favorite button is the skull: dull iron when off, blood red with lit eyes when on.
Everything must be original. Do not imitate any real band's logo, mascot or album cover.

SCREENS (design each at 390px and 1280px wide)
1. Log in: emblem, wordmark, email, password, button, the line "Metal is invite only. Ask the owner for a link.", and an error state.
2. Join by invite: name, email, password. Also the version for a used or expired invite.
3. Library: search field, filter chips (Favorites, then genres such as Thrash, Doom, Black, Death), and a grid of songs. Each song shows a 16:9 YouTube thumbnail, title, artist and the skull favorite button. Also design the empty library and "No songs match".
4. Song: a 16:9 YouTube player, title, artist, genre, who added it, notes, favorite button, "Open on YouTube", Edit, and Delete with a confirm step.
5. Add song: YouTube link first, then title, artist, genre, notes. Pasting a link fills in the title and artist, so show the loading and filled-in states.
6. Crew (owner only): form to create an invite link, the created link with a copy button, waiting invites with Revoke, and the member list with Remove.

NAVIGATION
Phones: a fixed bottom bar with Library, Add song and Crew. Wide screens: the same links in the header. "Log out" is in the header on both.

RULES
- Touch targets at least 44px. Text contrast at least 4.5:1. Visible keyboard focus.
- Blackletter or display type only for the wordmark, headings and song titles. Use a plain, readable font for body text, labels and buttons. Google Fonts only.
- Textures must be light: CSS or small inline SVG, no large images. Never put texture behind small text.
- Motion is short and rare, and is switched off under prefers-reduced-motion.
- Long titles must wrap without breaking the layout. Test with "The Philosopher of the Endless Winter (Live in Oslo)".
- Leave the YouTube player itself uncovered and unmodified.

DELIVER
One self-contained HTML file with plain CSS and no frameworks, showing every screen and state above. Put all colors, fonts, spacing and borders in CSS custom properties at the top of the file. Use realistic made-up song and artist names, and plain dark placeholders for thumbnails. Before the code, describe the direction in five sentences or fewer, listing the palette as hex values and the fonts.
