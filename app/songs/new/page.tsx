import type { Metadata } from "next";
import { Shell } from "@/components/shell";
import { SongForm } from "@/components/song-form";
import { requireUser } from "@/lib/auth";
import { GENRES, usedGenres } from "@/lib/songs";

export const metadata: Metadata = { title: "Add song" };

export default async function NewSong() {
  const user = await requireUser();
  const genres = [...new Set([...GENRES, ...(await usedGenres())])];
  return (
    <Shell user={user} page="add">
      <h1>Add song</h1>
      <SongForm genres={genres} />
    </Shell>
  );
}
