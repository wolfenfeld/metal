"use server";

import { randomUUID, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  endSession, hashToken, newToken, recordFailure, requireOwner, requireUser, startSession, tooManyFailures,
} from "./auth";
import { db } from "./db";
import { hashPassword, MIN_PASSWORD, verifyPassword } from "./password";
import { canEdit, getSong } from "./songs";
import { parseYouTubeId, splitVideoTitle, watchUrl } from "./youtube";

export type FormState = { error?: string; inviteToken?: string };

const INVITE_MS = 7 * 24 * 60 * 60 * 1000;
const SLOW_DOWN = "Too many failed attempts. Try again in 15 minutes.";

const field = (form: FormData, name: string, max = 200) => String(form.get(name) ?? "").trim().slice(0, max);
const isUniqueViolation = (error: unknown) => /UNIQUE constraint failed/i.test(String(error));

function readAccount(form: FormData): { error: string } | { name: string; email: string; password: string } {
  const name = field(form, "name", 60);
  const email = field(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!name) return { error: "Enter your name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  if (password.length < MIN_PASSWORD) return { error: `Use a password of at least ${MIN_PASSWORD} characters.` };
  if (password.length > 200) return { error: "Use a password of at most 200 characters." };
  return { name, email, password };
}

export async function setup(_: FormState, form: FormData): Promise<FormState> {
  const expected = process.env.SETUP_CODE;
  if (!expected) return { error: "SETUP_CODE is not set on the server." };
  if (await tooManyFailures()) return { error: SLOW_DOWN };
  const given = hashToken(field(form, "code"));
  if (!timingSafeEqual(Buffer.from(given), Buffer.from(hashToken(expected)))) {
    await recordFailure();
    return { error: "That setup code is wrong." };
  }
  const account = readAccount(form);
  if ("error" in account) return account;
  const id = randomUUID();
  const result = await (await db()).execute({
    sql: `insert into users (id, email, name, password_hash, role, created_at)
          select ?, ?, ?, ?, 'owner', ? where not exists (select 1 from users)`,
    args: [id, account.email, account.name, await hashPassword(account.password), Date.now()],
  });
  if (!result.rowsAffected) return { error: "Metal is already set up. Log in instead." };
  await startSession(id);
  redirect("/");
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  if (await tooManyFailures()) return { error: SLOW_DOWN };
  const password = String(form.get("password") ?? "").slice(0, 200);
  const { rows } = await (await db()).execute({
    sql: "select id, password_hash from users where email = ?",
    args: [field(form, "email").toLowerCase()],
  });
  // Hash even for an unknown email, so timing does not reveal who has an account.
  const valid = rows[0]
    ? await verifyPassword(password, String(rows[0].password_hash))
    : (await hashPassword(password), false);
  if (!valid) {
    await recordFailure();
    return { error: "Wrong email or password." };
  }
  await startSession(String(rows[0].id));
  redirect("/");
}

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

export async function acceptInvite(token: string, _: FormState, form: FormData): Promise<FormState> {
  const account = readAccount(form);
  if ("error" in account) return account;
  const id = randomUUID();
  const hash = hashToken(token);
  const now = Date.now();
  try {
    // One transaction: the invite is spent if, and only if, the account is created.
    const [created] = await (await db()).batch(
      [
        {
          sql: `insert into users (id, email, name, password_hash, role, created_at)
                select ?, ?, ?, ?, 'member', ?
                where exists (select 1 from invites where token_hash = ? and used_at is null and expires_at > ?)`,
          args: [id, account.email, account.name, await hashPassword(account.password), now, hash, now],
        },
        {
          sql: "update invites set used_at = ? where token_hash = ? and exists (select 1 from users where id = ?)",
          args: [now, hash, id],
        },
      ],
      "write",
    );
    if (!created.rowsAffected) return { error: "This invite was already used or has expired. Ask for a new one." };
  } catch (error) {
    if (isUniqueViolation(error)) return { error: "That email already has an account. Log in instead." };
    throw error;
  }
  await startSession(id);
  redirect("/");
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
