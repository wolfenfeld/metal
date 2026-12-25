// Values from Firebase console → Project settings → Your apps → Web app.
// These are designed to be public; the Firestore rules are what protect the data.
export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
};

// Google accounts that can invite people and edit any song.
// Keep in sync with adminEmails() in firestore.rules.
export const adminEmails = ["wolfenfeld@gmail.com"];
