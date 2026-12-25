// Public Firebase web configuration. These values identify your Firebase project;
// they are not server secrets. Replace every placeholder with your Firebase console values.
export const firebaseConfig = {
  apiKey: "PASTE_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "PASTE_MESSAGING_SENDER_ID",
  appId: "PASTE_APP_ID"
};

// AdSense is disabled until Google approves the site and gives you a publisher ID.
// Example: "ca-pub-1234567890123456"
export const adsConfig = { enabled: false, publisherId: "", slots: { top: "", inline: "", bottom: "" } };
