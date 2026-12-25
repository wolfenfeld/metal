import Link from "next/link";
import { FavoriteButton } from "@/components/favorite-button";
import { PlayIcon, SearchIcon } from "@/components/icons";
import { Shell } from "@/components/shell";
import { Emblem } from "@/components/skull";
import { requireUser } from "@/lib/auth";
import { listSongs, usedGenres } from "@/lib/songs";
import { thumbUrl } from "@/lib/youtube";

type Search = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

export default async function Library({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireUser();
  const params = await searchParams;
  const filter = { q: one(params.q), genre: one(params.genre), favorites: one(params.favorites) === "1" };
  const [songs, genres] = await Promise.all([listSongs(user.id, filter), usedGenres()]);
  const filtered = Boolean(filter.q || filter.genre || filter.favorites);

  const href = (change: Partial<typeof filter>) => {
    const next = { ...filter, ...change };
    const query = new URLSearchParams();
    if (next.q) query.set("q", next.q);
    if (next.genre) query.set("genre", next.genre);
    if (next.favorites) query.set("favorites", "1");
    return query.size ? `/?${query}` : "/";
  };

  return (
    <Shell user={user} page="library">
      <h1 className="visually-hidden">Library</h1>
      <form className="search" action="/" key={filter.q}>
        <button aria-label="Search"><SearchIcon /></button>
        <input type="search" name="q" defaultValue={filter.q} placeholder="Search songs, artists…" aria-label="Search songs" />
        {filter.genre && <input type="hidden" name="genre" value={filter.genre} />}
        {filter.favorites && <input type="hidden" name="favorites" value="1" />}
      </form>
      <div className="chips" role="group" aria-label="Filters">
        <Link href={href({ favorites: !filter.favorites })} aria-current={filter.favorites || undefined}>Favorites</Link>
        {genres.map((genre) => (
          <Link
            key={genre}
            href={href({ genre: filter.genre === genre ? "" : genre })}
            aria-current={filter.genre === genre || undefined}
          >
            {genre}
          </Link>
        ))}
      </div>
      {songs.length ? (
        <ul className="songs">
          {songs.map((song) => (
            <li key={song.id} className="song plate">
              <Link href={`/songs/${song.id}`} className="song-link">
                <span className="thumb">
                  <img src={thumbUrl(song.youtube_id)} alt="" width={320} height={180} loading="lazy" />
                  <PlayIcon />
                </span>
                <span className="song-title">{song.title}</span>
                <span className="song-artist">{song.artist}</span>
              </Link>
              <FavoriteButton id={song.id} title={song.title} favorite={Boolean(song.favorite)} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <Emblem />
          <p>{filtered ? "No songs match." : "Dead silence. Add the first song."}</p>
          {filtered
            ? <Link href="/" className="button">Clear filters</Link>
            : <Link href="/songs/new" className="button">Add song</Link>}
        </div>
      )}
    </Shell>
  );
}
