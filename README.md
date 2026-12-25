# Metal

A private, invite-only library of heavy songs. Each song links to its YouTube video and plays in the app. Works on phones and desktops.

- One owner, who invites people with single-use links that last 7 days
- Everyone can add songs; you can edit or delete your own, and the owner can edit or delete any
- Search, genre filters and personal favorites
- Pasting a YouTube link fills in the title and artist

Built with Next.js and libSQL (a local SQLite file in development, Turso in production).

## Run it locally

Needs Node 22.18 or newer.

    npm install
    cp .env.example .env.local    # then set SETUP_CODE
    npm run dev

Open http://localhost:3666. The first visit asks for the setup code and creates the owner account.

## Deploy

1. Create a database at [turso.tech](https://turso.tech) and copy its URL and an auth token.
2. Import this repository at [vercel.com](https://vercel.com/new).
3. Set `SETUP_CODE` (`openssl rand -hex 16`), `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in the Vercel project, then deploy.
4. Open the site and create the owner account. Tables are created automatically.

Invite people from the Crew page. The app sends no email: you copy the link and send it yourself.

## Forgotten password

    npm run reset-password -- someone@example.com

This prints a new random password. It uses the database in `.env.local`, so put the Turso values there to reset a password on the live site.

## Development

    npm test
    npm run typecheck
    npm run build

Colors and fonts are at the top of `app/globals.css` and in `app/layout.tsx`. The prompt for a new design is in `docs/gemini-design-prompt.md`.
