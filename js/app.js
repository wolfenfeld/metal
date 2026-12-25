// Metal: an invite-only library of heavy songs.
import { firebaseConfig, adminEmails } from "./firebase-config.js";
import { icons } from "./icons.js";
import { hasTabContent, hasTabName, MAX_TAB_BYTES, openTab, TAB_TYPES } from "./tab.js";
import { embedUrl, lookupVideo, parseYouTubeId, thumbUrl, watchUrl } from "./youtube.js";

const GENRES = [
  "Heavy metal", "Thrash", "Death", "Black", "Doom", "Power", "Prog",
  "Metalcore", "Folk", "Industrial", "Nu metal", "Sludge", "Hard rock",
];

const $app = document.getElementById("app");
const params = new URLSearchParams(location.search);
const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
const mode = params.has("demo") ? "demo" : isLocal && params.has("emulator") ? "emulator" : "";

// ---------- HTML helpers ----------
class Raw { constructor(text) { this.text = text; } }
const raw = (text) => new Raw(text);
const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const render = (value) => {
  if (value === null || value === undefined || value === false) return "";
  if (value instanceof Raw) return value.text;
  return Array.isArray(value) ? value.map(render).join("") : escapeHtml(value);
};
/** Builds HTML, escaping every inserted value unless it was itself made with html or raw. */
const html = (parts, ...values) => raw(parts.reduce((out, part, i) => out + render(values[i - 1]) + part));
const icon = (name) => raw(icons[name]);
const show = (element, content) => { element.innerHTML = render(content); };

// ---------- state ----------
// The invite code survives the Google sign-in round trip.
if (params.get("invite")) {
  sessionStorage.setItem("metal-invite", params.get("invite"));
  history.replaceState(null, "", location.pathname + (mode ? `?${mode}` : "") + location.hash);
}

let backend;
let player = null; // the open tab, if any
const S = { user: null, role: null, songs: null, favorites: new Set(), stop: [], q: "", genre: "", onlyFavorites: false };

const canEdit = (song) => S.role === "admin" || song.addedBy === S.user.uid;
const findSong = (id) => S.songs?.find((song) => song.id === id);
const route = () => location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
const go = (path) => { location.hash = `#/${path}`; };

function explain(error) {
  console.error(error);
  if (error.code === "permission-denied") return "You don't have permission to do that.";
  if (error.code === "unavailable" || error.code === "auth/network-request-failed") return "You seem to be offline. Try again.";
  if (error.code === "auth/unauthorized-domain") return "This address isn't in Firebase's authorized domains. See README.md.";
  return error.code ? "Something went wrong. Try again." : error.message;
}

// ---------- start ----------
async function start() {
  if (!mode && !firebaseConfig.apiKey) {
    return gate("Not set up yet", html`<p class="hint">Firebase isn't connected. See README.md.</p>
      ${isLocal && html`<a class="button" href="?demo">Open the preview</a>`}`);
  }
  try {
    const { createBackend } = await import(mode === "demo" ? "./demo.js" : "./fb.js");
    backend = createBackend(firebaseConfig, adminEmails, mode === "emulator");
  } catch (error) {
    console.error(error);
    return gate("No signal", html`<p class="hint">Metal couldn't connect. Check your connection and reload.</p>`);
  }
  backend.onAuth(onUser);
  window.addEventListener("hashchange", () => { if (S.role) { page(); scrollTo(0, 0); } });
}

async function onUser(user) {
  S.stop.forEach((stop) => stop());
  Object.assign(S, { user, role: null, songs: null, favorites: new Set(), stop: [], q: "", genre: "", onlyFavorites: false });
  if (!user) return signInGate();
  show($app, html`<p class="loading">Checking the guest list…</p>`);
  let problem = "";
  try {
    let role = await backend.role(user);
    const code = sessionStorage.getItem("metal-invite");
    if (!role && code) {
      try {
        await backend.redeemInvite(code, user);
        role = "member";
      } catch (error) {
        problem = explain(error);
      }
    }
    sessionStorage.removeItem("metal-invite");
    if (S.user !== user) return;
    S.role = role;
  } catch (error) {
    return gate("No signal", html`<p class="error" role="alert">${explain(error)}</p>
      <button class="button" data-act="reload">Try again</button>`);
  }
  if (!S.role) {
    return gate("Not on the list", html`
      ${problem && html`<p class="error" role="alert">${problem}</p>`}
      <p class="hint">You're signed in as ${user.email}. Metal is invite only, so ask the owner for a link.</p>
      <button class="button" data-act="sign-out">Use another account</button>`);
  }
  const failed = (error) => { if (S.user === user) gate("No signal", html`<p class="error" role="alert">${explain(error)}</p>
    <button class="button" data-act="reload">Try again</button>`); };
  S.stop = [
    backend.watchSongs((songs) => {
      const first = !S.songs;
      S.songs = songs.sort((a, b) => b.createdAt - a.createdAt);
      if (first) page(); else refresh();
    }, failed),
    backend.watchFavorites(user.uid, (ids) => { S.favorites = new Set(ids); if (S.songs) refresh(); }, failed),
  ];
}

// ---------- signed-out pages ----------
function gate(heading, body) {
  closeTab();
  document.title = "Metal";
  show($app, html`<main class="gate">
    <img class="gate-emblem" src="assets/emblem.svg" alt="" width="436" height="356">
    <img class="gate-wordmark" src="assets/wordmark.svg" alt="Metal" width="284" height="114">
    <h1>${heading}</h1>${body}</main>`);
}

function signInGate() {
  const invited = sessionStorage.getItem("metal-invite");
  gate(invited ? "Join the crew" : "Enter the vault", html`
    <button class="button google" data-act="sign-in">${icon("google")}Sign in with Google</button>
    <p class="error" role="alert"></p>
    <p class="hint">${invited ? "Your invite is tied to the Google account you choose." : "Metal is invite only. Ask the owner for a link."}</p>`);
}

// ---------- signed-in pages ----------
function page() {
  if (!S.songs) return;
  closeTab();
  const [view = "library", id, action, tabId] = route();
  const song = view === "song" ? findSong(id) : null;
  let current = view, title, body;
  if (view === "add") [title, body] = ["Add song", songForm()];
  else if (view === "crew" && S.role === "admin") [title, body] = ["Crew", html`<h1>Crew</h1><div id="crew"><p class="hint">Loading…</p></div>`];
  else if (song && action === "edit" && canEdit(song)) [title, body] = ["Edit song", songForm(song)];
  else if (song && action === "tab") [title, body] = [`${song.title} tab`, html`<div id="tab"><p class="hint">Loading the tab…</p></div>`];
  else if (song) [title, body] = [song.title, songPage(song)];
  else if (view === "song") [title, body] = ["Not found", html`<h1>Nothing buried here</h1><p class="hint">That song isn't in the library.</p>`];
  else [current, title, body] = ["library", "Library", libraryPage()];

  document.title = title === "Library" ? "Metal" : `${title} · Metal`;
  const link = (path, key, label) => html`<a href="#/${path}" ${raw(current === key ? 'aria-current="page"' : "")}>${label}</a>`;
  show($app, html`
    <header class="top">
      <a href="#/" class="brand"><img src="assets/wordmark.svg" alt="Metal" width="284" height="114"></a>
      <button class="text-button" data-act="sign-out">Log out</button>
    </header>
    <nav class="nav" aria-label="Main">
      ${link("", "library", "Library")}${link("add", "add", "Add song")}${S.role === "admin" && link("crew", "crew", "Crew")}
    </nav>
    <main class="page">${body}</main>`);
  if (current === "library") refresh();
  if (current === "crew") loadCrew();
  if (song && action === "tab") loadTab(song, tabId);
  else if (song && document.getElementById("tabs")) loadTabs(song);
}

/** Updates the parts that depend on live data, without disturbing the search field or a playing video. */
function refresh() {
  const results = document.getElementById("results");
  if (results) {
    show(document.getElementById("chips"), chips());
    show(results, songList());
  }
  for (const button of document.querySelectorAll('[data-act="favorite"]')) {
    button.setAttribute("aria-pressed", S.favorites.has(button.dataset.id));
  }
}

const favoriteButton = (song, tile) => html`
  <button class="${tile ? "tile favorite" : "favorite"}" data-act="favorite" data-id="${song.id}"
    aria-pressed="${S.favorites.has(song.id)}" aria-label="Favorite ${song.title}">${icon("skull")}${tile && "Favorite"}</button>`;

function libraryPage() {
  return html`<h1 class="visually-hidden">Library</h1>
    <div class="search">${icon("search")}<input type="search" data-search value="${S.q}" placeholder="Search songs, artists…" aria-label="Search songs"></div>
    <div class="chips" id="chips" role="group" aria-label="Filters"></div>
    <div id="results"></div>`;
}

function chips() {
  const genres = [...new Set([...S.songs.map((song) => song.genre), S.genre])].filter(Boolean).sort();
  return html`<button data-act="only-favorites" aria-pressed="${S.onlyFavorites}">Favorites</button>
    ${genres.map((genre) => html`<button data-act="genre" data-genre="${genre}" aria-pressed="${S.genre === genre}">${genre}</button>`)}`;
}

function songList() {
  const q = S.q.trim().toLowerCase();
  const songs = S.songs.filter((song) =>
    (!S.genre || song.genre === S.genre) &&
    (!S.onlyFavorites || S.favorites.has(song.id)) &&
    (!q || `${song.artist} ${song.title} ${song.artist}`.toLowerCase().includes(q)));
  if (!songs.length) {
    return html`<div class="empty"><img src="assets/emblem.svg" alt="" width="436" height="356">
      ${S.songs.length
        ? html`<p>No songs match.</p><button class="button" data-act="clear">Clear filters</button>`
        : html`<p>Dead silence. Add the first song.</p><a href="#/add" class="button">Add song</a>`}</div>`;
  }
  return html`<ul class="songs">${songs.map((song) => html`<li class="song plate">
    <a href="#/song/${song.id}" class="song-link">
      <span class="thumb"><img src="${thumbUrl(song.id)}" alt="" width="320" height="180" loading="lazy">${icon("play")}</span>
      <span class="song-title">${song.title}</span><span class="song-artist">${song.artist}</span>
    </a>${favoriteButton(song)}</li>`)}</ul>`;
}

function songPage(song) {
  const details = [song.genre, song.addedByName && `Added by ${song.addedByName}`].filter(Boolean).join(" · ");
  return html`<article class="song-page">
    <iframe class="player" src="${embedUrl(song.id)}" title="${song.title} by ${song.artist}"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"></iframe>
    <div><h1>${song.title}</h1><p class="song-artist">${song.artist}</p></div>
    <div class="tiles">
      ${favoriteButton(song, true)}
      <a class="tile" href="${watchUrl(song.id)}" target="_blank" rel="noopener" aria-label="Open on YouTube">${icon("video")}YouTube</a>
      ${canEdit(song) && html`<a class="tile" href="#/song/${song.id}/edit">${icon("edit")}Edit</a>
        <details><summary class="tile">${icon("trash")}Delete</summary>
          <button class="button danger" data-act="delete-song" data-id="${song.id}">Yes, delete it for everyone</button></details>`}
    </div>
    <div id="play-tab"></div>
    <p class="error" role="alert"></p>
    <section><h2>Guitar tabs</h2><div id="tabs"><p class="hint">Loading…</p></div></section>
    ${details && html`<section><h2>Track details</h2><p>${details}</p></section>`}
    ${song.notes && html`<section><h2>Notes</h2><p class="notes">${song.notes}</p></section>`}
  </article>`;
}

// ---------- Guitar Pro tabs ----------
const canDeleteTab = (song, tab) => canEdit(song) || tab.addedBy === S.user.uid;

async function loadTabs(song) {
  let content, play;
  try {
    const tabs = await backend.listTabs(song.id);
    play = tabs.length > 0 && html`<a class="button primary" href="#/song/${song.id}/tab/${tabs[0].id}">${icon("play")}Play guitar tab</a>`;
    content = html`
      ${tabs.length > 0 && html`<ul class="rows">${tabs.map((tab) => html`<li>
        <a href="#/song/${song.id}/tab/${tab.id}">${tab.name}<small>Added by ${tab.addedByName}</small></a>
        ${canDeleteTab(song, tab) && html`<details class="confirm"><summary class="text-button">Delete</summary>
          <button class="button danger" data-act="delete-tab" data-song="${song.id}" data-id="${tab.id}">Yes, delete</button></details>`}
      </li>`)}</ul>`}
      <label class="button">Add Guitar Pro file<input type="file" class="visually-hidden" data-tab-file="${song.id}"></label>
      <p class="error" role="alert" id="tab-error"></p>`;
  } catch (error) {
    content = html`<p class="error" role="alert">${explain(error)}</p>`;
  }
  const element = document.getElementById("tabs");
  if (!element || route()[1] !== song.id) return;
  show(element, content);
  show(document.getElementById("play-tab"), play);
}

async function uploadTab(input) {
  const [file] = input.files;
  if (!file) return;
  const label = input.closest("label");
  const message = document.getElementById("tab-error");
  const song = findSong(input.dataset.tabFile);
  message.textContent = "";
  label.classList.add("busy");
  input.disabled = true;
  try {
    if (!hasTabName(file.name)) throw new Error(`That isn't a Guitar Pro file. Metal takes ${TAB_TYPES.join(", ")}.`);
    if (file.size > MAX_TAB_BYTES) throw new Error("That file is too big. The limit is 900 KB.");
    if (file.name.length > 150) throw new Error("That file name is too long.");
    const data = new Uint8Array(await file.arrayBuffer());
    if (!hasTabContent(data)) throw new Error("Metal couldn't read that file. It may be damaged.");
    await backend.addTab(song.id, file.name, data, S.user);
    await loadTabs(song);
  } catch (error) {
    message.textContent = explain(error);
  } finally {
    label.classList.remove("busy");
    input.disabled = false;
    input.value = "";
  }
}

function closeTab() {
  player?.destroy();
  player = null;
}

async function loadTab(song, tabId) {
  const root = document.getElementById("tab");
  const fail = (text) => {
    if (!root.isConnected) return;
    closeTab();
    show(root, html`<h1>${song.title}</h1><p class="error" role="alert">${text}</p><a class="button" href="#/song/${song.id}">Back to the song</a>`);
  };
  try {
    const tab = (await backend.listTabs(song.id)).find((item) => item.id === tabId);
    if (!root.isConnected) return;
    if (!tab) return fail("That tab was deleted.");
    S.tab = tab;
    show(root, html`
      <div><h1>${song.title}</h1><p class="song-artist">${song.artist}</p>
        <a class="text-button" href="#/song/${song.id}">Back to the song</a><button class="text-button" data-act="download">Download</button></div>
      <div class="tab-bar">
        <button class="button" data-act="play" disabled>Play</button>
        <button class="button" data-act="stop" disabled>Stop</button>
        <label>Speed<select data-speed>${[50, 60, 70, 80, 90, 100].map((n) => html`<option value="${n / 100}" ${raw(n === 100 ? "selected" : "")}>${n}%</option>`)}</select></label>
        <label hidden>Track<select data-track></select></label>
      </div>
      <div class="sheet"><div id="sheet"></div></div>`);
    const opened = await openTab(document.getElementById("sheet"), tab.data, {
      onTracks(names) {
        const select = root.querySelector("[data-track]");
        show(select, names.map((name, i) => html`<option value="${i}">${name || `Track ${i + 1}`}</option>`));
        select.parentElement.hidden = names.length < 2;
      },
      onReady() { root.querySelectorAll('[data-act="play"], [data-act="stop"]').forEach((button) => { button.disabled = false; }); },
      onPlaying(playing) { root.querySelector('[data-act="play"]').textContent = playing ? "Pause" : "Play"; },
      onError: () => fail("Metal couldn't read that file. It may be damaged."),
    });
    if (root.isConnected && root.querySelector("#sheet")) player = opened; else opened?.destroy();
  } catch (error) {
    fail(explain(error));
  }
}

function songForm(song) {
  const genres = [...new Set([...GENRES, ...S.songs.map((s) => s.genre)])].filter(Boolean);
  return html`<h1>${song ? "Edit song" : "Add song"}</h1>
    <form class="form" data-form="song" data-id="${song?.id}">
      ${!song && html`<label>YouTube link<input name="link" inputmode="url" autocapitalize="none" autocorrect="off" required placeholder="https://youtu.be/…"></label>
        <p class="hint" role="status" id="lookup"></p>`}
      <label>Song title<input name="title" required maxlength="200" value="${song?.title}"></label>
      <label>Artist<input name="artist" required maxlength="200" value="${song?.artist}"></label>
      <label>Genre (optional)<input name="genre" list="genres" maxlength="40" value="${song?.genre}"></label>
      <datalist id="genres">${genres.map((genre) => html`<option value="${genre}"></option>`)}</datalist>
      <label>Notes (optional)<textarea name="notes" rows="3" maxlength="2000">${song?.notes}</textarea></label>
      <p class="error" role="alert"></p>
      <button class="button">${song ? "Save changes" : "Add song"}</button>
    </form>`;
}

async function loadCrew(newCode) {
  let members, invites;
  try {
    [members, invites] = await Promise.all([backend.listMembers(), backend.listInvites()]);
  } catch (error) {
    const crew = document.getElementById("crew");
    if (crew) show(crew, html`<p class="error" role="alert">${explain(error)}</p>`);
    return;
  }
  const crew = document.getElementById("crew");
  if (!crew) return;
  const open = invites.filter((invite) => !invite.usedBy && invite.expiresAt > Date.now());
  const link = newCode && `${location.origin}${location.pathname}?${mode ? `${mode}&` : ""}invite=${encodeURIComponent(newCode)}`;
  const day = (ms) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  show(crew, html`
    <section><h2>Invite someone</h2>
      <form class="form" data-form="invite">
        <label>Who is it for?<input name="note" required maxlength="60" autocomplete="off"></label>
        <p class="error" role="alert"></p><button class="button">Create invite link</button>
      </form>
      ${link && html`<div class="invite-link">
        <label for="invite-link">Send this link. It works for one person, for 7 days.</label>
        <input id="invite-link" readonly value="${link}">
        <button class="button" data-act="copy">Copy link</button></div>`}
    </section>
    ${open.length > 0 && html`<section><h2>Waiting to join</h2><ul class="rows">${open.map((invite) => html`<li>
      <span>${invite.note}<small>Expires ${day(invite.expiresAt)}</small></span>
      <button class="text-button" data-act="revoke" data-id="${invite.id}">Revoke</button></li>`)}</ul></section>`}
    <section><h2>Add by email</h2>
      <form class="form" data-form="member">
        <label>Google account<input name="email" type="email" required maxlength="200" autocomplete="off"></label>
        <p class="error" role="alert"></p><button class="button">Add without an invite</button>
      </form></section>
    <section><h2>Members</h2><ul class="rows">
      <li><span>${S.user.name}<small>${S.user.email}</small></span><small>Owner</small></li>
      ${members.map((member) => html`<li><span>${member.name || member.id}${member.name && html`<small>${member.id}</small>`}</span>
        <details class="confirm"><summary class="text-button">Remove</summary>
          <button class="button danger" data-act="remove-member" data-id="${member.id}">Yes, remove</button></details></li>`)}
    </ul></section>`);
}

// ---------- events ----------
const actions = {
  "sign-in": () => backend.signIn(),
  "sign-out": () => backend.signOut(),
  reload: () => location.reload(),
  favorite: ({ id }) => backend.setFavorite(S.user.uid, id, !S.favorites.has(id)),
  "only-favorites": () => { S.onlyFavorites = !S.onlyFavorites; refresh(); },
  genre: ({ genre }) => { S.genre = S.genre === genre ? "" : genre; refresh(); },
  clear: () => { Object.assign(S, { q: "", genre: "", onlyFavorites: false }); page(); },
  "delete-song": async ({ id }) => { await backend.deleteSong(id); go(""); },
  "delete-tab": async ({ song, id }) => { await backend.deleteTab(song, id); await loadTabs(findSong(song)); },
  play: () => player?.playPause(),
  stop: () => player?.stop(),
  download: () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([S.tab.data]));
    link.download = S.tab.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  },
  revoke: async ({ id }) => { await backend.deleteInvite(id); await loadCrew(); },
  "remove-member": async ({ id }) => { await backend.removeMember(id); await loadCrew(); },
  copy: async (_, button) => {
    const input = document.getElementById("invite-link");
    try {
      await navigator.clipboard.writeText(input.value);
      button.textContent = "Copied";
    } catch {
      input.select();
      button.textContent = "Select the link and copy it";
    }
  },
};

const forms = {
  async song(values, form) {
    const { link, ...text } = values;
    if (!text.title || !text.artist) throw new Error("Enter both the song title and the artist.");
    let { id } = form.dataset;
    if (id) {
      await backend.updateSong(id, text);
    } else {
      id = parseYouTubeId(link);
      if (!id) throw new Error("Paste a link to a YouTube video.");
      if (findSong(id)) throw new Error("That video is already in the library.");
      await backend.addSong(id, text, S.user);
    }
    go(`song/${id}`);
  },
  async invite({ note }) { await loadCrew(await backend.createInvite(note)); },
  async member({ email }) { await backend.addMember(email.toLowerCase()); await loadCrew(); },
};

/** Runs something that can fail, with its button disabled, and shows the error beside it. */
async function attempt(button, area, task) {
  const message = area?.querySelector(".error");
  if (message) message.textContent = "";
  button.disabled = true;
  try {
    await task();
  } catch (error) {
    if (message) message.textContent = explain(error); else alert(explain(error));
  } finally {
    button.disabled = false;
  }
}

$app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-act]");
  if (button) attempt(button, button.closest(".gate, .song-page"), () => actions[button.dataset.act](button.dataset, button));
});

$app.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  const values = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
  attempt(form.querySelector(".button"), form, () => forms[form.dataset.form](values, form));
});

$app.addEventListener("input", (event) => {
  if (event.target.matches("[data-search]")) { S.q = event.target.value; refresh(); }
  if (event.target.name === "link") prefill(event.target);
});

$app.addEventListener("change", (event) => {
  if (event.target.matches("[data-tab-file]")) uploadTab(event.target);
  if (event.target.matches("[data-speed]")) player?.setSpeed(Number(event.target.value));
  if (event.target.matches("[data-track]")) player?.setTrack(Number(event.target.value));
});

let lastLookup = "";
async function prefill(input) {
  const id = parseYouTubeId(input.value);
  if (!id || id === lastLookup) return;
  lastLookup = id;
  const { title, artist } = input.form.elements;
  const hint = document.getElementById("lookup");
  hint.textContent = "Looking up the video…";
  const video = await lookupVideo(id);
  if (lastLookup === id) lastLookup = "";
  if (!input.isConnected || parseYouTubeId(input.value) !== id) return;
  if (!video) { hint.textContent = "Couldn't look up that video. Fill in the details yourself."; return; }
  title.value ||= video.title;
  artist.value ||= video.artist;
  hint.textContent = "Filled in from YouTube. Check that it's right.";
}

start();
