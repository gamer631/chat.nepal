# Chat.Nepal

A login-based community messaging website. The Firebase implementation is on the `firebase-chat-platform` branch; the original Node.js/Express/Socket.IO/SQLite app remains on `main`.

## Firebase version features
- Email/password registration and login, Google sign-in and password-reset email.
- Unique usernames, display names and optional country profiles.
- Six public real-time rooms: Lobby, Friendship, Music, Movies, Gaming and Travel.
- One-to-one private conversations with persistent message history.
- Online presence, people search, recent DM list, message pagination (latest 50).
- Block and report actions, moderator report review and account bans.
- Responsive mobile/desktop layout, dark/light themes, safety/legal pages and optional AdSense placement (disabled until approval).

## Free Firebase setup
Follow **[FIREBASE_SETUP.md](FIREBASE_SETUP.md)**. Create a Firebase project on the Spark plan, enable Email/Password and Google Authentication, create Realtime Database, paste the web config into `public/firebase-config.js`, then run:

```powershell
npm install -g firebase-tools
firebase login
firebase use --add
firebase deploy --only database
firebase deploy --only hosting
```

Firebase Hosting provides an HTTPS `web.app` subdomain at no charge within its free quota.

## Important capacity limits
Realtime Database Spark currently allows up to 100 simultaneous connections, 1 GB stored data and 10 GB monthly downloads. The product target of 10,000 means registered accounts over time, not 10,000 concurrent connections. Capacity depends on active users and message/download volume. Monitor quotas in Firebase Console; the free plan is not unlimited.

## Security and limitations
- Database rules restrict access to account-owned data, public rooms, bounded message queries and member-only private messages.
- Moderators are provisioned manually by the project owner in Firebase Realtime Database under `admins/{AUTH_UID}: true`.
- Age is self-declared (18+), not verified. Messages are not end-to-end encrypted.
- This Spark/client-only release does not include Cloud Functions, server-side rate limiting, automated content moderation, automatic data retention cleanup, file uploads, push notifications or email-verification enforcement.
- AdSense is off by default. Approval, eligibility and revenue are not guaranteed. Publish a real support email and ensure the site complies with Google's policies before applying.
- Do not add billing or paid Firebase products unless you intentionally choose to.

## Original server version
The original SQLite implementation remains on `main` with its existing Docker/Node setup and tests. It can be run locally with `npm install` and `npm start`.
