// Values from Firebase console → Project settings → Your apps → Web app.
// These are designed to be public; the Firestore rules are what protect the data.
export const firebaseConfig = {
  apiKey: "AIzaSyDq8aJxAzpJ1qtTuFn7xUE0Bo53Bj82FOk",
  authDomain: "metal-fe50.firebaseapp.com",
  projectId: "metal-fe50",
  storageBucket: "metal-fe50.firebasestorage.app",
  messagingSenderId: "948767563196",
  appId: "1:948767563196:web:52e83e60c9695f4cd81fb9",
};

// Google accounts that can invite people and edit any song.
// Keep in sync with adminEmails() in firestore.rules.
export const adminEmails = ["wolfenfeld@gmail.com"];
