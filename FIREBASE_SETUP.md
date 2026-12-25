# Chat.Nepal Firebase setup — free Spark plan

The `firebase-chat-platform` branch adds a Firebase client application while keeping the original Node/SQLite app on `main`. No paid server or Cloud Functions are used by this version.

## Create your Firebase project
1. Open https://console.firebase.google.com/ and create a project.
2. Go to **Authentication → Sign-in method**. Enable **Email/Password** and **Google**.
3. Go to **Authentication → Settings → Authorized domains**. Add localhost and the Firebase Hosting domain.
4. Go to **Realtime Database**, create a database in a nearby available region, and choose locked mode.
5. Go to **Project settings → General → Your apps**, register a Web app and copy its config.

## Configure this repository
The Firebase project ID and auth domain are prefilled in `public/firebase-config.js`. Replace the remaining placeholders with the values from your Firebase Web App config. Use the exact Realtime Database URL displayed in the console. The web config is public by design; never put service-account credentials or private keys in it.

## Automatic GitHub deployment
The branch includes `.github/workflows/firebase-deploy.yml`. After merging the branch into `main`, add a Firebase service-account JSON key as a GitHub Actions repository secret named `FIREBASE_SERVICE_ACCOUNT_CHAT_NEPAL_7F61E` (Settings → Secrets and variables → Actions → New repository secret). Do not commit the JSON key or paste it into chat. The service account needs permission to deploy Firebase Hosting and Realtime Database rules. Then run the **Deploy Chat.Nepal to Firebase Hosting** workflow manually, or push a relevant change to `main`.

## Manual deployment
Install Firebase CLI on your computer:
```powershell
npm install -g firebase-tools
firebase login
firebase use --add
firebase deploy --only database
firebase deploy --only hosting
```
Choose your Firebase project when prompted. The free HTTPS URL will look like `https://YOUR_PROJECT_ID.web.app`.

## Make your account a moderator
1. Register your own account and finish the profile setup.
2. In Firebase Console → Authentication → Users, copy your account UID.
3. In Realtime Database → Data, add the following JSON (replace the UID):
```json
{"admins":{"YOUR_AUTH_UID":true}}
```
Only project owners should grant moderator access. The database rules deny client-side writes to the admins list.

## AdSense
Ads are disabled until you receive approval. Apply at https://www.google.com/adsense/start/ after the site has original publisher content, complete privacy/contact details and an active moderation process. If approved, set `adsConfig.enabled` to true and enter your publisher and ad-slot IDs in `public/firebase-config.js`, then deploy Hosting again. Never click your own ads or encourage invalid clicks. Approval and earnings are not guaranteed.

## Free plan limits and realistic capacity
- Realtime Database Spark currently has a 100 simultaneous-connection limit, 1 GB stored data and 10 GB downloaded data per month.
- The 10,000 target means total accounts over time, not 10,000 people online at once. 10,000 concurrent users requires paid-scale infrastructure.
- The client loads only the latest 50 messages per open chat and limits people/inbox lists.
- Do not add file/image uploads until you have a reviewed storage and bandwidth budget.
- Spark quotas are not unlimited. Monitor usage in Firebase Console; service can be restricted when a quota is exceeded.
- The age confirmation is self-declared, not verified. Messages are stored and are not end-to-end encrypted. Presence is best-effort. Reports require a human moderator.
- This client-only free release does not include server-side spam detection, automated moderation, email verification enforcement, or automatic deletion/retention jobs. Do not describe it as fully end-to-end encrypted or age-verified.

## Local preview
```powershell
npm install -g firebase-tools
firebase emulators:start --only hosting,database,auth
```
The original Node/SQLite implementation remains available on the main branch for rollback.
