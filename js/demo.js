// Local preview backend (open index.html?demo). Keeps everything in memory; no Firebase needed.
export function createBackend() {
  const user = { uid: "demo", email: "demo@example.com", name: "Demo" };
  const song = (id, title, artist, genre, createdAt, notes = "") =>
    [id, { id, title, artist, genre, notes, createdAt, addedBy: "demo", addedByName: "Demo" }];
  const songs = new Map([
    song("WM8bTdBs-cw", "One", "Metallica", "Thrash", 1, "The double-kick part at the end."),
    song("CD-E-LDc384", "Enter Sandman", "Metallica", "Heavy metal", 2),
  ]);
  const favorites = new Set(["WM8bTdBs-cw"]);
  const members = new Map([["friend@example.com", { id: "friend@example.com", name: "Friend" }]]);
  const invites = new Map();
  const tabs = new Map();
  // An original riff, so the preview has a tab to play.
  const ready = fetch("assets/example.gp").then(async (response) => new Uint8Array(await response.arrayBuffer()))
    .then((data) => tabs.set("WM8bTdBs-cw", [
      { id: "example", name: "Example riff.gp", data, addedBy: "demo", addedByName: "Demo" },
    ]));
  const watchers = { auth: () => {}, songs: () => {}, favorites: () => {} };
  const tellSongs = () => watchers.songs([...songs.values()]);
  const tellFavorites = () => watchers.favorites([...favorites]);
  return {
    onAuth(cb) { watchers.auth = cb; setTimeout(() => cb(user)); },
    async signIn() { watchers.auth(user); },
    async signOut() { watchers.auth(null); },
    async role() { return "admin"; },
    async redeemInvite() {},
    watchSongs(cb) { watchers.songs = cb; setTimeout(tellSongs); return () => {}; },
    async addSong(id, data) { songs.set(...song(id, data.title, data.artist, data.genre, Date.now(), data.notes)); tellSongs(); },
    async updateSong(id, data) { songs.set(id, { ...songs.get(id), ...data }); tellSongs(); },
    async deleteSong(id) { songs.delete(id); tabs.delete(id); tellSongs(); },
    async listTabs(songId) { await ready; return [...(tabs.get(songId) ?? [])]; },
    async addTab(songId, name, data) {
      const list = tabs.get(songId) ?? [];
      tabs.set(songId, [...list, { id: `tab-${Date.now()}`, name, data, addedBy: "demo", addedByName: "Demo" }]);
    },
    async deleteTab(songId, id) { tabs.set(songId, tabs.get(songId).filter((tab) => tab.id !== id)); },
    watchFavorites(uid, cb) { watchers.favorites = cb; setTimeout(tellFavorites); return () => {}; },
    async setFavorite(uid, id, on) { on ? favorites.add(id) : favorites.delete(id); tellFavorites(); },
    async listMembers() { return [...members.values()]; },
    async addMember(email) { members.set(email, { id: email }); },
    async removeMember(email) { members.delete(email); },
    async listInvites() { return [...invites.values()]; },
    async createInvite(note) {
      const id = `demo-${invites.size + 1}`;
      invites.set(id, { id, note, usedBy: null, expiresAt: Date.now() + 7 * 864e5 });
      return id;
    },
    async deleteInvite(code) { invites.delete(code); },
  };
}
