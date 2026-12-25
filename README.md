# Chat.Nepal

Adults-only guest chat community with six rooms: Lobby, Friendship, Music, Movies, Gaming and Travel.

## Features
- Guest joining without email registration (self-declared 18+ confirmation).
- Unique-in-session nickname profile fields and six live rooms.
- Socket.IO public chat, direct messages, typing indicator, online-user list/search, unread room counters and sound alerts.
- Basic link and configurable word filtering, rate limits, HTML escaping in the browser, local mute, persistent block and message reporting.
- Admin password login, report review/close, kick/temporary IP ban, public-message deletion, room management and filtered-word management, with a protected moderator console.
- SQLite persistence for messages, reports, bans, blocks, filter words and admin events.
- Message retention cleanup, privacy/safety/rules/FAQ/contact/terms/cookies pages, sitemap and robots.
- Responsive dark/light interface.

## Requirements
Node.js 20+ and npm.

## Run locally
1. Copy `.env.example` to `.env`.
2. Set long random values for `SESSION_SECRET`, `IP_HASH_SECRET` and `ADMIN_PASSWORD`.
3. Install dependencies: `npm install`.
4. Start: `npm start`.
5. Open http://localhost:3000.

The SQLite database is created in `data/chat.sqlite`. Set `DB_PATH` to use another persistent disk path.

## Deploy with Docker

1. Install Docker Desktop (Windows/macOS) or Docker Engine + Compose (Linux).
2. Copy `.env.example` to `.env`.
3. Set unique random values for `SESSION_SECRET` and `IP_HASH_SECRET` (at least 32 characters each), and a strong `ADMIN_PASSWORD` (at least 16 characters).
4. Set `SITE_URL` to the exact public origin, including `https://` and no path (for example, `https://chat.example.com`).
5. Run `docker compose up -d --build`.
6. Open `http://localhost:3000` and check `/api/health`.

Docker Compose stores SQLite data in the named `chat-nepal-data` volume. Back up this volume regularly. Put the service behind a TLS reverse proxy before exposing it publicly. Set `TRUST_PROXY` to the exact number of trusted proxy hops only after confirming your hosting topology. Do not expose the container directly to the public internet without HTTPS.

## Deploy on a Node.js host

Use a Node.js 20+ host with persistent disk storage. Set all environment variables in the host dashboard. Set `NODE_ENV=production`, `SITE_URL`, and configure `TRUST_PROXY` to the exact number of trusted reverse-proxy hops used by your host (do not guess). Enable HTTPS at the host or reverse proxy. Keep the database directory on persistent storage and back it up.

## Admin API
POST `/api/admin/login` with JSON `{"password":"..." }` to receive a short-lived bearer token. Use that token for:
- GET `/api/admin/reports`
- GET `/api/admin/messages`
- DELETE `/api/admin/messages/:id`
- POST `/api/admin/reports/:id/close`
- POST `/api/admin/kick` with `nickname`
- POST `/api/admin/ban` with `nickname`, `minutes`, `reason`
- GET/POST `/api/admin/rooms` and DELETE `/api/admin/rooms/:name`
- POST `/api/admin/filter` with `word`
- DELETE `/api/admin/filter/:word`

Do not expose the admin password in client-side code. Open `/admin.html` for the visual moderator console. Keep the URL and password restricted to trusted moderators.

## Important security and product limitations
- Age is self-declared, not independently verified. Do not advertise verified age assurance.
- This is not end-to-end encrypted. Moderators/server operators can access stored messages.
- IP bans use keyed hashes rather than storing raw IP addresses. Configure proxy trust correctly.
- The word/link filter is a basic abuse reduction layer, not a complete moderation solution. Moderators still need an active response process.
- Direct messages currently use live socket delivery; they are not persisted as private history.
- A deployment needs HTTPS, persistent storage, backups, monitoring, a real support contact and a moderation response process before public launch.

## Tests
Run `npm test`. The test suite includes a local guest-join integration check; complete broader socket/browser/load testing before public production use.
