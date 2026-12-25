# Metal

A private, invite-only library of heavy songs. Each song links to its YouTube video and plays in the app. Works on phones and desktops.

- Sign in with Google; no passwords are stored
- One owner, who invites people with single-use links that last 7 days
- Everyone can add songs; you can edit or delete your own, and the owner can edit or delete any
- Search, genre filters and personal favorites
- Pasting a YouTube link fills in the title and artist

Built with Next.js and libSQL (a local SQLite file in development, Turso in production).

## Set up Google sign-in

Do this once, with your personal Google account.

1. In the [Google Cloud console](https://console.cloud.google.com/), create a project named Metal.
2. Open **Google Auth Platform** and fill in the app name and your email. Choose **External** as the audience.
3. Under **Audience**, publish the app. While it is in testing, only people you list there can sign in. Metal asks only for name and email, which should not need Google's review.
4. Under **Clients**, create a client of type **Web application** with this authorized redirect URI:

       http://localhost:3666/auth/google/callback

   Once the site is online, add its address too: `https://YOUR-SITE/auth/google/callback`.
5. Copy the client ID and client secret. Never commit the secret.

## Run it locally

Needs Node 22.18 or newer.

    npm install
    cp .env.example .env.local    # then fill in OWNER_EMAIL and the Google values
    npm run dev

Open http://localhost:3666 and sign in with the `OWNER_EMAIL` account, which becomes the owner. Use `localhost`, not an IP address: Google refuses to send people back to one.

## Deploy

1. Create a database at [turso.tech](https://turso.tech) and copy its URL and an auth token.
2. Import this repository at [vercel.com](https://vercel.com/new).
3. Set `OWNER_EMAIL`, `ALLOWED_EMAILS` (optional), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in the Vercel project, then deploy.
4. Add the site's callback address to the Google client (step 4 above), then sign in. Tables are created automatically.

Invite people from the Crew page, or list their addresses in `ALLOWED_EMAILS` to let them in without an invite. The app sends no email: you copy the link and send it yourself.

## Development

    npm test
    npm run typecheck
    npm run build

Colors and fonts are at the top of `app/globals.css` and in `app/layout.tsx`. The prompt for a new design is in `docs/gemini-design-prompt.md`.
