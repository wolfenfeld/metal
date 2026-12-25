import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Shell } from "@/components/shell";
import { SongForm } from "@/components/song-form";
import { requireUser } from "@/lib/auth";
import { canEdit, GENRES, getSong, usedGenres } from "@/lib/songs";
import { watchUrl } from "@/lib/youtube";

export const metadata: Metadata = { title: "Edit song" };

export default async function EditSong({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const song = await getSong(user.id, (await params).id);
  if (!song || !canEdit(user, song)) notFound();
  const { id, title, artist, genre, notes } = song;
  const genres = [...new Set([...GENRES, ...(await usedGenres())])];
  return (
    <Shell user={user}>
      <h1>Edit song</h1>
      <SongForm song={{ id, title, artist, genre, notes, link: watchUrl(song.youtube_id) }} genres={genres} />
    </Shell>
  );
}
