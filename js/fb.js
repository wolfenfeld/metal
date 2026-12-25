// Firebase backend: Google sign-in, guest list, songs and favorites.
const V = "13.1.0";
const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
const {
  getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signInWithCredential,
  getRedirectResult, onAuthStateChanged, signOut: fbSignOut,
} = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`);
const {
  getFirestore, connectFirestoreEmulator, Bytes, addDoc, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
  collection, onSnapshot, writeBatch, serverTimestamp, Timestamp,
} = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);

const INVITE_MS = 7 * 24 * 60 * 60 * 1000;
const lower = (email) => (email || "").trim().toLowerCase();

/** With `emulate`, talks to the local Firebase emulators and signs in as any email you type. */
export function createBackend(config, adminEmails, emulate = false) {
  const app = initializeApp(emulate ? { apiKey: "demo", projectId: "demo-metal" } : config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (emulate) {
    connectAuthEmulator(auth, "http://localhost:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "localhost", 8088);
  }
  getRedirectResult(auth).catch((error) => console.error(error));

  const userOf = (u) => u && { uid: u.uid, email: lower(u.email), name: (u.displayName || u.email || "").slice(0, 100) };
  const all = async (name) => (await getDocs(collection(db, name))).docs.map((d) => ({ id: d.id, ...d.data() }));

  return {
    onAuth(cb) { return onAuthStateChanged(auth, (u) => cb(userOf(u))); },

    async signIn() {
      if (emulate) {
        const email = prompt("Emulator: sign in as which email?");
        if (!email) return;
        const token = JSON.stringify({ sub: email, email, email_verified: true, name: email.split("@")[0] });
        await signInWithCredential(auth, GoogleAuthProvider.credential(token));
        return;
      }
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      try {
        await signInWithPopup(auth, provider);
      } catch (e) {
        if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"].includes(e.code)) {
          await signInWithRedirect(auth, provider);
        } else if (e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") {
          throw e;
        }
      }
    },
    signOut() { return fbSignOut(auth); },

    /** "admin", "member", or null for someone who is not on the guest list. */
    async role(user) {
      if (adminEmails.map(lower).includes(user.email)) return "admin";
      return (await getDoc(doc(db, "members", user.email))).exists() ? "member" : null;
    },
    async redeemInvite(code, user) {
      const ref = doc(db, "invites", code);
      const invite = (await getDoc(ref)).data();
      if (!invite || invite.usedBy || invite.expiresAt.toMillis() < Date.now()) {
        throw new Error("That invite was already used, revoked or has expired.");
      }
      const batch = writeBatch(db);
      batch.set(doc(db, "members", user.email), { invite: code, joinedAt: serverTimestamp(), name: user.name });
      batch.update(ref, { usedBy: user.email, usedAt: serverTimestamp() });
      await batch.commit();
    },

    // ----- songs -----
    watchSongs(cb, onError) {
      return onSnapshot(collection(db, "songs"), (snap) => cb(snap.docs.map((d) => {
        const { createdAt, ...song } = d.data({ serverTimestamps: "estimate" });
        return { id: d.id, ...song, createdAt: createdAt.toMillis() };
      })), onError);
    },
    addSong(id, song, user) {
      return setDoc(doc(db, "songs", id), {
        ...song, addedBy: user.uid, addedByName: user.name, createdAt: serverTimestamp(),
      });
    },
    updateSong(id, song) { return updateDoc(doc(db, "songs", id), song); },
    async deleteSong(id) {
      const batch = writeBatch(db);
      (await getDocs(collection(db, "songs", id, "tabs"))).forEach((tab) => batch.delete(tab.ref));
      batch.delete(doc(db, "songs", id));
      await batch.commit();
    },

    // ----- Guitar Pro tabs -----
    async listTabs(songId) {
      const snap = await getDocs(collection(db, "songs", songId, "tabs"));
      return snap.docs.map((d) => ({ ...d.data(), id: d.id, data: d.data().data.toUint8Array() }));
    },
    addTab(songId, name, data, user) {
      return addDoc(collection(db, "songs", songId, "tabs"), {
        name, data: Bytes.fromUint8Array(data), addedBy: user.uid, addedByName: user.name, createdAt: serverTimestamp(),
      });
    },
    deleteTab(songId, id) { return deleteDoc(doc(db, "songs", songId, "tabs", id)); },

    watchFavorites(uid, cb, onError) {
      return onSnapshot(collection(db, "users", uid, "favorites"), (snap) => cb(snap.docs.map((d) => d.id)), onError);
    },
    setFavorite(uid, id, on) {
      const ref = doc(db, "users", uid, "favorites", id);
      return on ? setDoc(ref, { at: serverTimestamp() }) : deleteDoc(ref);
    },

    // ----- admin -----
    listMembers() { return all("members"); },
    addMember(email) { return setDoc(doc(db, "members", lower(email)), { joinedAt: serverTimestamp() }); },
    removeMember(email) { return deleteDoc(doc(db, "members", email)); },
    async listInvites() {
      return (await all("invites")).map((i) => ({ ...i, expiresAt: i.expiresAt.toMillis() }));
    },
    async createInvite(note) {
      const bytes = crypto.getRandomValues(new Uint8Array(24));
      const code = btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_");
      await setDoc(doc(db, "invites", code), {
        note, createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + INVITE_MS), usedBy: null,
      });
      return code;
    },
    deleteInvite(code) { return deleteDoc(doc(db, "invites", code)); },
  };
}
