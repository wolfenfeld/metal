import { db } from "./db";
import type { User } from "./auth";

export const GENRES = [
  "Heavy metal", "Thrash", "Death", "Black", "Doom", "Power", "Prog",
  "Metalcore", "Folk", "Industrial", "Nu metal", "Sludge", "Hard rock",
];

export type Song = {
  id: string;
  title: string;
  artist: string;
  genre: string;
  youtube_id: string;
  notes: string;
  added_by: string | null;
  added_by_name: string | null;
  favorite: number;
};

const SELECT = `select s.id, s.title, s.artist, s.genre, s.youtube_id, s.notes, s.added_by,
    u.name as added_by_name, f.song_id is not null as favorite
  from songs s
  left join users u on u.id = s.added_by
  left join favorites f on f.song_id = s.id and f.user_id = ?`;

export async function listSongs(userId: string, filter: { q: string; genre: string; favorites: boolean }) {
  const where: string[] = [];
  const args: string[] = [userId];
  if (filter.q) {
    where.push("(instr(lower(s.title), lower(?)) or instr(lower(s.artist), lower(?)))");
    args.push(filter.q, filter.q);
  }
  if (filter.genre) {
    where.push("s.genre = ?");
    args.push(filter.genre);
  }
  if (filter.favorites) where.push("f.song_id is not null");
  const sql = `${SELECT} ${where.length ? `where ${where.join(" and ")}` : ""} order by s.created_at desc`;
  return (await (await db()).execute({ sql, args })).rows as unknown as Song[];
}

export async function getSong(userId: string, id: string): Promise<Song | undefined> {
  const { rows } = await (await db()).execute({ sql: `${SELECT} where s.id = ?`, args: [userId, id] });
  return rows[0] as unknown as Song | undefined;
}

export async function usedGenres(): Promise<string[]> {
  const { rows } = await (await db()).execute("select distinct genre from songs where genre <> '' order by genre");
  return rows.map((row) => String(row.genre));
}

export const canEdit = (user: User, song: Song) => user.role === "owner" || song.added_by === user.id;
