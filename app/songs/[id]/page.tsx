import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FavoriteButton } from "@/components/favorite-button";
import { Shell } from "@/components/shell";
import { deleteSong } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { canEdit, getSong } from "@/lib/songs";
import { embedUrl, watchUrl } from "@/lib/youtube";

export const metadata: Metadata = { title: "Song" };

export default async function SongPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const song = await getSong(user.id, (await params).id);
  if (!song) notFound();
  return (
    <Shell user={user}>
      <article className="song-page">
        <iframe
          className="player"
          src={embedUrl(song.youtube_id)}
          title={`${song.title} by ${song.artist}`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        />
        <div className="song-head">
          <div>
            <h1>{song.title}</h1>
            <p className="song-artist">{song.artist}</p>
          </div>
          <FavoriteButton id={song.id} title={song.title} favorite={Boolean(song.favorite)} />
        </div>
        {song.notes && <p className="notes">{song.notes}</p>}
        <p className="hint">
          {[song.genre, song.added_by_name && `Added by ${song.added_by_name}`].filter(Boolean).join(" · ")}
        </p>
        <div className="actions">
          <a className="button" href={watchUrl(song.youtube_id)} target="_blank" rel="noopener">Open on YouTube</a>
          {canEdit(user, song) && (
            <>
              <Link className="button quiet" href={`/songs/${song.id}/edit`}>Edit</Link>
              <details className="confirm">
                <summary className="button quiet">Delete</summary>
                <form action={deleteSong.bind(null, song.id)}>
                  <button className="button danger">Yes, delete it for everyone</button>
                </form>
              </details>
            </>
          )}
        </div>
      </article>
    </Shell>
  );
}
