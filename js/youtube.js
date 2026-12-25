const ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "www.youtube-nocookie.com",
]);

/** Returns the video id of a YouTube link, or null when it is not one. */
export function parseYouTubeId(input) {
  const text = input.trim();
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  let id;
  if (url.hostname === "youtu.be") {
    id = url.pathname.split("/")[1];
  } else if (HOSTS.has(url.hostname)) {
    const [, kind, value] = url.pathname.split("/");
    id = kind === "watch" ? url.searchParams.get("v") : ["shorts", "embed", "live"].includes(kind) ? value : null;
  }
  return id && ID.test(id) ? id : null;
}

/** Guesses artist and title from a video's title and channel name. */
export function splitVideoTitle(videoTitle, channel) {
  const clean = videoTitle
    .replace(/\s*[([][^)\]]*(official|video|audio|lyric|remaster|visuali[sz]er|\bHD\b|\b4K\b)[^)\]]*[)\]]/gi, "")
    .trim();
  const match = clean.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (match) return { artist: match[1].trim(), title: match[2].trim() };
  const artist = channel.replace(/\s+-\s+Topic$|VEVO$/i, "").trim();
  const prefix = `${artist}:`.toLowerCase();
  const title = clean.toLowerCase().startsWith(prefix) ? clean.slice(prefix.length).trim() : clean;
  return { artist, title };
}

export const watchUrl = (id) => `https://www.youtube.com/watch?v=${id}`;
export const embedUrl = (id) => `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
export const thumbUrl = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

/** Looks a video up on YouTube to prefill the song form. Null when it cannot be found. */
export async function lookupVideo(id) {
  try {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watchUrl(id))}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return null;
    const video = await response.json();
    return splitVideoTitle(video.title ?? "", video.author_name ?? "");
  } catch {
    return null;
  }
}
