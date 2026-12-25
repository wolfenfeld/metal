import { readFileSync } from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import { assertFails as no, assertSucceeds as yes, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import {
  Bytes, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, setLogLevel, Timestamp, updateDoc, writeBatch,
} from "firebase/firestore";

setLogLevel("silent");
const VIDEO = "WM8bTdBs-cw", OTHER = "CD-E-LDc384";
const soon = () => Timestamp.fromMillis(Date.now() + 60_000);
let env, owner, friend, second, stranger, unverified, anonymous;

before(async () => {
  env = await initializeTestEnvironment({ projectId: "demo-metal", firestore: { rules: readFileSync("firestore.rules", "utf8") } });
  const as = (email, verified = true) => env.authenticatedContext(email.split("@")[0], { email, email_verified: verified }).firestore();
  owner = as("Wolfenfeld@gmail.com");
  friend = as("friend@x.com");
  second = as("second@x.com");
  stranger = as("stranger@x.com");
  unverified = as("wolfenfeld@gmail.com", false);
  anonymous = env.unauthenticatedContext().firestore();
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "members/friend@x.com"), {});
    await setDoc(doc(db, "members/second@x.com"), {});
    await setDoc(doc(db, "songs", VIDEO), song("friend", { createdAt: Timestamp.now() }));
    await setDoc(doc(db, "songs", VIDEO, "tabs/first"), tab("second", { createdAt: Timestamp.now() }));
    await setDoc(doc(db, "invites/open"), { note: "", usedBy: null, expiresAt: soon() });
    await setDoc(doc(db, "invites/used"), { note: "", usedBy: "a@x.com", expiresAt: soon() });
    await setDoc(doc(db, "invites/old"), { note: "", usedBy: null, expiresAt: Timestamp.fromMillis(1) });
  });
});

const song = (uid, change = {}) => ({
  title: "One", artist: "Metallica", genre: "", notes: "", addedBy: uid, addedByName: uid, createdAt: serverTimestamp(), ...change,
});
const tab = (uid, change = {}) => ({
  name: "Song.gp5", data: Bytes.fromUint8Array(new Uint8Array(10)), addedBy: uid, addedByName: uid, createdAt: serverTimestamp(), ...change,
});
const redeem = (db, email, code) => {
  const batch = writeBatch(db);
  batch.set(doc(db, "members", email), { invite: code, joinedAt: serverTimestamp(), name: "X" });
  batch.update(doc(db, "invites", code), { usedBy: email, usedAt: serverTimestamp() });
  return batch.commit();
};

test("only the owner and members read songs", async () => {
  for (const db of [owner, friend]) await yes(getDocs(collection(db, "songs")));
  for (const db of [stranger, unverified, anonymous]) await no(getDocs(collection(db, "songs")));
});

test("members add valid songs, once, as themselves", async () => {
  await yes(setDoc(doc(friend, "songs", OTHER), song("friend")));
  await no(setDoc(doc(second, "songs", OTHER), song("second")));
  await no(setDoc(doc(stranger, "songs/aaaaaaaaaaa"), song("stranger")));
  for (const change of [{ addedBy: "second" }, { title: "" }, { title: "x".repeat(201) }, { notes: 5 }, { extra: 1 }, { createdAt: soon() }]) {
    await no(setDoc(doc(friend, "songs/aaaaaaaaaaa"), song("friend", change)));
  }
  await no(setDoc(doc(friend, "songs/not-a-video-id"), song("friend")));
});

test("songs are changed only by whoever added them, or the owner", async () => {
  await no(updateDoc(doc(second, "songs", VIDEO), { title: "Mine" }));
  await no(deleteDoc(doc(second, "songs", VIDEO)));
  await yes(updateDoc(doc(friend, "songs", VIDEO), { title: "New" }));
  await no(updateDoc(doc(friend, "songs", VIDEO), { addedBy: "second" }));
  await yes(updateDoc(doc(owner, "songs", VIDEO), { title: "Newer" }));
  await yes(deleteDoc(doc(owner, "songs", VIDEO)));
});

test("an open invite lets one person in", async () => {
  await yes(redeem(stranger, "stranger@x.com", "open"));
  await yes(getDocs(collection(stranger, "songs")));
  const late = env.authenticatedContext("late", { email: "late@x.com", email_verified: true }).firestore();
  await no(redeem(late, "late@x.com", "open"));
});

test("nobody gets in any other way", async () => {
  await no(redeem(stranger, "stranger@x.com", "used"));
  await no(redeem(stranger, "stranger@x.com", "old"));
  await no(redeem(stranger, "someone-else@x.com", "open"));
  await no(setDoc(doc(stranger, "members/stranger@x.com"), {}));
  await no(setDoc(doc(stranger, "members/stranger@x.com"), { invite: "open", joinedAt: serverTimestamp(), name: "X" }));
  await no(updateDoc(doc(stranger, "invites/open"), { usedBy: "stranger@x.com" }));
  await no(updateDoc(doc(friend, "invites/open"), { expiresAt: soon() }));
  await no(redeem(unverified, "wolfenfeld@gmail.com", "open"));
});

test("only the owner manages the crew", async () => {
  await yes(getDocs(collection(owner, "members")));
  await yes(getDocs(collection(owner, "invites")));
  await yes(setDoc(doc(owner, "members/new@x.com"), { joinedAt: serverTimestamp() }));
  await yes(setDoc(doc(owner, "invites/fresh"), { note: "", usedBy: null, createdAt: serverTimestamp(), expiresAt: soon() }));
  await no(getDocs(collection(friend, "members")));
  await no(getDocs(collection(friend, "invites")));
  await no(setDoc(doc(friend, "members/new2@x.com"), {}));
  await no(setDoc(doc(friend, "invites/mine"), { usedBy: null, expiresAt: soon() }));
  await yes(getDoc(doc(friend, "members/friend@x.com")));
  await no(getDoc(doc(friend, "members/second@x.com")));
});

test("a removed member is locked out at once", async () => {
  await yes(deleteDoc(doc(owner, "members/friend@x.com")));
  await no(getDocs(collection(friend, "songs")));
  await no(updateDoc(doc(friend, "songs", VIDEO), { title: "Still here" }));
});

test("favorites are private", async () => {
  await yes(setDoc(doc(friend, "users/friend/favorites", VIDEO), { at: serverTimestamp() }));
  await yes(getDocs(collection(friend, "users/friend/favorites")));
  await no(getDocs(collection(second, "users/friend/favorites")));
  await no(setDoc(doc(stranger, "users/stranger/favorites", VIDEO), { at: serverTimestamp() }));
});

test("members read and add Guitar Pro tabs", async () => {
  const at = (db, id, song = VIDEO) => doc(db, "songs", song, "tabs", id);
  const bytes = (size) => Bytes.fromUint8Array(new Uint8Array(size));
  await yes(getDocs(collection(friend, "songs", VIDEO, "tabs")));
  await no(getDocs(collection(stranger, "songs", VIDEO, "tabs")));
  await yes(setDoc(at(friend, "a"), tab("friend", { name: "Loud.GP5", data: bytes(900_000) })));
  await no(setDoc(at(stranger, "b"), tab("stranger")));
  await no(setDoc(at(friend, "b", OTHER), tab("friend")));
  for (const change of [
    { name: "virus.exe" }, { name: ".gp5" }, { name: `${"x".repeat(150)}.gp5` }, { data: "text" }, { data: bytes(0) },
    { data: bytes(900_001) }, { addedBy: "second" }, { extra: 1 },
  ]) await no(setDoc(at(friend, "b"), tab("friend", change)));
  await no(updateDoc(at(second, "first"), { name: "New.gp5" }));
});

test("tabs are deleted by whoever added them or the song, or the owner", async () => {
  const first = (db) => doc(db, "songs", VIDEO, "tabs/first");
  const third = env.authenticatedContext("third", { email: "third@x.com", email_verified: true }).firestore();
  await yes(setDoc(doc(owner, "members/third@x.com"), {}));
  await no(deleteDoc(first(third)));
  await yes(deleteDoc(first(second)));
  await yes(setDoc(first(second), tab("second")));
  await yes(deleteDoc(first(owner)));
  await yes(setDoc(first(second), tab("second")));
  const batch = writeBatch(friend);
  batch.delete(first(friend));
  batch.delete(doc(friend, "songs", VIDEO));
  await yes(batch.commit());
});
