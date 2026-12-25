# Metal

A private, invite-only library of heavy songs. Each song links to its YouTube video and plays in the app. Works on phones and desktops.

- Sign in with Google
- One owner, who adds people by email or sends single-use invite links that last 7 days
- Everyone can add songs; you can edit or delete your own, and the owner can edit or delete any
- Attach Guitar Pro files (.gp, .gp3, .gp4, .gp5, .gpx, up to 900 KB) to a song, then read, play, slow down or download them
- Search, genre filters and personal favorites
- Pasting a YouTube link fills in the title and artist

## How it's built

The same setup as shelf-awareness: plain HTML, CSS and JavaScript modules with no build step, hosted on GitHub Pages. Firebase provides Google sign-in and the database (Cloud Firestore).

```
index.html            page shell
css/app.css           styles; colors are at the top
js/app.js             the app: pages and events
js/fb.js              Firebase backend
js/demo.js            local preview backend (?demo)
js/youtube.js         YouTube links and lookups
js/tab.js             Guitar Pro tab player (alphaTab, loaded from jsDelivr)
js/firebase-config.js Firebase web settings + owner email
firestore.rules       access rules: the only thing protecting the data
assets/               artwork
```

| Firestore path | What it holds | Who can read / write |
|---|---|---|
| `members/{email}` | guest list | owner; each person can read their own entry |
| `invites/{code}` | invite links | owner; a signed-in person can redeem one for themselves |
| `songs/{videoId}` | the library | members read and add; the person who added a song, or the owner, changes it |
| `songs/{videoId}/tabs/{id}` | Guitar Pro files | members read and add; whoever added the tab or the song, or the owner, deletes it |
| `users/{uid}/favorites/{videoId}` | favorites | only that person |

This repository is public, so keep members' email addresses and tab files out of it. Add people on the Crew page.

## One-time setup

The Firebase project is `metal-fe50`. These steps are how it was made, in case it is ever rebuilt.

1. **Firebase project**: create one named Metal at [console.firebase.google.com](https://console.firebase.google.com) (Analytics not needed).
2. **Authentication** → Sign-in method → enable **Google**. Under Settings → Authorized domains, add `metal.wolfenfeld.com`, and `localhost` for local use.
3. **Firestore Database** → Create database (production mode). Rules tab → paste `firestore.rules` → Publish.
4. **Project settings** → Your apps → add a **Web app** → copy its values into `js/firebase-config.js`.
5. **GitHub** → repository Settings → Pages → Deploy from branch `main`, folder `/ (root)`.
6. Open the site and sign in as the owner. Add people on the **Crew** page.

After changing `firestore.rules`, publish it again. GitHub Pages does not do that.

## Custom domain

The site lives at **https://metal.wolfenfeld.com**. DNS is a `CNAME` record `metal` → `wolfenfeld.github.io.` in the eNom host records for `wolfenfeld.com` (leave the other records alone). The domain is set by the `CNAME` file here, under Settings → Pages, with Enforce HTTPS on. It must also be in Firebase's authorized domains, or Google sign-in fails with `auth/unauthorized-domain`.

## Local use

    npm run dev

- http://localhost:3666 uses the real library.
- http://localhost:3666/?demo is a preview with sample songs and no Firebase.
- http://localhost:3666/?emulator uses the Firebase emulators; start them with `npm run emulators`. You can sign in as any email.

## Tests

    npm install
    npm test
    npm run test:rules

The rules tests and the emulators need the Firebase CLI and Java 21 or newer.
