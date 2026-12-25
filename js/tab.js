// Reads and plays Guitar Pro files with alphaTab (https://alphatab.net), loaded only when a tab is opened.
const BASE = "https://cdn.jsdelivr.net/npm/@coderline/alphatab@1.9.0/dist/";

export const TAB_TYPES = [".gp", ".gp3", ".gp4", ".gp5", ".gpx"];
// Tabs are stored in Firestore documents, which hold at most 1 MiB. Keep in sync with firestore.rules.
export const MAX_TAB_BYTES = 900_000;

export const hasTabName = (name) => TAB_TYPES.some((type) => name.toLowerCase().endsWith(type));

/** Checks how the file starts: a version line (gp3 to gp5), a zip (gp) or a BCF container (gpx). */
export function hasTabContent(bytes) {
  const start = String.fromCharCode(...bytes.subarray(0, 31));
  return start.includes("GUITAR PRO") || start.startsWith("PK") || start.startsWith("BCF");
}

let library;
function loadLibrary() {
  library ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${BASE}alphaTab.min.js`;
    script.crossOrigin = "anonymous";
    script.onload = () => resolve(window.alphaTab);
    script.onerror = () => { library = undefined; script.remove(); reject(new Error("The tab player couldn't load. Check your connection.")); };
    document.head.append(script);
  });
  return library;
}

/** Draws a tab into `element`. Callbacks: onTracks(names), onReady(), onPlaying(bool), onError(). */
export async function openTab(element, bytes, { onTracks, onReady, onPlaying, onError }) {
  const alphaTab = await loadLibrary();
  if (!element.isConnected) return null;
  const ink = "#1b1712";
  const phone = element.clientWidth < 600;
  const api = new alphaTab.AlphaTabApi(element, {
    core: { scriptFile: `${BASE}alphaTab.min.js`, fontDirectory: `${BASE}font/` },
    display: {
      scale: phone ? 0.7 : 1,
      padding: phone ? [4, 10] : [24, 20],
      staveProfile: phone ? alphaTab.StaveProfile.Tab : alphaTab.StaveProfile.Default,
      resources: {
        mainGlyphColor: ink, secondaryGlyphColor: "#1b171266", scoreInfoColor: ink,
        staffLineColor: "#8f8672", barSeparatorColor: "#5f5847", barNumberColor: "#9e1b1b",
      },
    },
    player: {
      playerMode: alphaTab.PlayerMode.EnabledAutomatic,
      soundFont: `${BASE}soundfont/sonivox.sf3`,
      scrollOffsetY: -110,
    },
  });
  api.error.on((error) => { console.error(error); onError(); });
  api.scoreLoaded.on((score) => onTracks(score.tracks.map((track) => track.name)));
  api.playerReady.on(onReady);
  api.playerStateChanged.on(({ state }) => onPlaying(state === alphaTab.synth.PlayerState.Playing));
  if (!api.load(bytes, [0])) onError();
  return {
    playPause: () => api.playPause(),
    stop: () => api.stop(),
    setSpeed: (speed) => { api.playbackSpeed = speed; },
    setTrack: (index) => api.renderTracks([api.score.tracks[index]]),
    destroy: () => api.destroy(),
  };
}
