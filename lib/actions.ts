"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { endSession, hashToken, newToken, requireOwner, requireUser } from "./auth";
import { db } from "./db";
import { canEdit, getSong } from "./songs";
import { parseYouTubeId, splitVideoTitle, watchUrl } from "./youtube";

export type FormState = { error?: string; inviteToken?: string };

const INVITE_MS = 7 * 24 * 60 * 60 * 1000;

const field = (form: FormData, name: string, max = 200) => String(form.get(name) ?? "").trim().slice(0, max);
const isUniqueViolation = (error: unknown) => /UNIQUE constraint failed/i.test(String(error));

export async function logout() {
  await endSession();
  redirect("/login");
}

export async function createInvite(_: FormState, form: FormData): Promise<FormState> {
  await requireOwner();
  const label = field(form, "label", 60);
  if (!label) return { error: "Say who the invite is for." };
  const token = newToken();
  const now = Date.now();
  await (await db()).execute({
    sql: "insert into invites (id, token_hash, label, created_at, expires_at) values (?, ?, ?, ?, ?)",
    args: [randomUUID(), hashToken(token), label, now, now + INVITE_MS],
  });
  revalidatePath("/crew");
  return { inviteToken: token };
}

export async function revokeInvite(id: string) {
  await requireOwner();
  await (await db()).execute({ sql: "delete from invites where id = ? and used_at is null", args: [id] });
  revalidatePath("/crew");
}

export async function removeMember(id: string) {
  await requireOwner();
  const { rows } = await (await db()).execute({ sql: "select role from users where id = ?", args: [id] });
  if (rows[0]?.role !== "member") return;
  await (await db()).batch(
    [
      { sql: "delete from sessions where user_id = ?", args: [id] },
      { sql: "delete from favorites where user_id = ?", args: [id] },
      { sql: "update songs set added_by = null where added_by = ?", args: [id] },
      { sql: "delete from users where id = ?", args: [id] },
    ],
    "write",
  );
  revalidatePath("/crew");
}

/** Looks a video up on YouTube to prefill the song form. Null when it cannot be found. */
export async function lookupVideo(link: string): Promise<{ title: string; artist: string } | null> {
  await requireUser();
  const id = parseYouTubeId(String(link));
  if (!id) return null;
  try {
    const response = await fetch(
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watchUrl(id))}`,
      { signal: AbortSignal.timeout(5000), cache: "no-store" },
    );
    if (!response.ok) return null;
    const video = (await response.json()) as { title?: string; author_name?: string };
    return splitVideoTitle(video.title ?? "", video.author_name ?? "");
  } catch {
    return null;
  }
}

export async function saveSong(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const youtubeId = parseYouTubeId(field(form, "link", 500));
  const title = field(form, "title");
  const artist = field(form, "artist");
  const genre = field(form, "genre", 40);
  const notes = field(form, "notes", 2000);
  if (!youtubeId) return { error: "Paste a link to a YouTube video." };
  if (!title || !artist) return { error: "Enter both the song title and the artist." };

  const songId = id ?? randomUUID();
  try {
    if (id) {
      const song = await getSong(user.id, id);
      if (!song || !canEdit(user, song)) return { error: "You can only edit songs you added." };
      await (await db()).execute({
        sql: "update songs set title = ?, artist = ?, genre = ?, youtube_id = ?, notes = ? where id = ?",
        args: [title, artist, genre, youtubeId, notes, id],
      });
    } else {
      await (await db()).execute({
        sql: `insert into songs (id, title, artist, genre, youtube_id, notes, added_by, created_at)
              values (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [songId, title, artist, genre, youtubeId, notes, user.id, Date.now()],
      });
    }
  } catch (error) {
    if (isUniqueViolation(error)) return { error: "That video is already in the library." };
    throw error;
  }
  revalidatePath("/");
  redirect(`/songs/${songId}`);
}

export async function deleteSong(id: string) {
  const user = await requireUser();
  const song = await getSong(user.id, id);
  if (song && canEdit(user, song)) {
    await (await db()).batch(
      [
        { sql: "delete from favorites where song_id = ?", args: [id] },
        { sql: "delete from songs where id = ?", args: [id] },
      ],
      "write",
    );
  }
  revalidatePath("/");
  redirect("/");
}

export async function setFavorite(songId: string, favorite: boolean) {
  const user = await requireUser();
  await (await db()).execute({
    sql: favorite
      ? "insert or ignore into favorites (user_id, song_id) select ?, id from songs where id = ?"
      : "delete from favorites where user_id = ? and song_id = ?",
    args: [user.id, songId],
  });
  revalidatePath("/");
  revalidatePath(`/songs/${songId}`);
}
