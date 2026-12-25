"use client";

import { useRef, useState } from "react";
import { lookupVideo, saveSong } from "@/lib/actions";
import { parseYouTubeId } from "@/lib/youtube";
import { ActionForm } from "./action-form";

type Values = { id: string; link: string; title: string; artist: string; genre: string; notes: string };

export function SongForm({ song, genres }: { song?: Values; genres: string[] }) {
  const title = useRef<HTMLInputElement>(null);
  const artist = useRef<HTMLInputElement>(null);
  const lastLookup = useRef("");
  const [hint, setHint] = useState("");

  async function prefill(link: string) {
    const id = parseYouTubeId(link);
    if (!id || id === lastLookup.current || (title.current?.value && artist.current?.value)) return;
    lastLookup.current = id;
    setHint("Looking up the video…");
    const video = await lookupVideo(link).catch(() => null);
    if (lastLookup.current !== id) return;
    if (!video) return setHint("Couldn't look up that video. Fill in the details yourself.");
    if (title.current && !title.current.value) title.current.value = video.title;
    if (artist.current && !artist.current.value) artist.current.value = video.artist;
    setHint("Filled in from YouTube. Check that it's right.");
  }

  return (
    <ActionForm action={saveSong.bind(null, song?.id ?? null)} submit={song ? "Save changes" : "Add song"}>
      <label>
        YouTube link
        <input
          name="link" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" required
          placeholder="https://youtu.be/…" defaultValue={song?.link}
          onChange={(event) => prefill(event.target.value)}
        />
      </label>
      <p className="hint" role="status">{hint}</p>
      <label>Song title<input ref={title} name="title" required maxLength={200} defaultValue={song?.title} /></label>
      <label>Artist<input ref={artist} name="artist" required maxLength={200} defaultValue={song?.artist} /></label>
      <label>
        Genre (optional)
        <input name="genre" list="genres" maxLength={40} defaultValue={song?.genre} />
      </label>
      <datalist id="genres">{genres.map((genre) => <option key={genre} value={genre} />)}</datalist>
      <label>Notes (optional)<textarea name="notes" rows={3} maxLength={2000} defaultValue={song?.notes} /></label>
    </ActionForm>
  );
}
