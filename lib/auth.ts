import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

const COOKIE = "metal_session";
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;

export type User = { id: string; email: string; name: string; role: "owner" | "member" };

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function startSession(userId: string) {
  const token = newToken();
  const now = Date.now();
  await (await db()).batch(
    [
      { sql: "delete from sessions where expires_at < ?", args: [now] },
      {
        sql: "insert into sessions (token_hash, user_id, expires_at) values (?, ?, ?)",
        args: [hashToken(token), userId, now + SESSION_MS],
      },
    ],
    "write",
  );
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    await (await db()).execute({
      sql: "delete from sessions where token_hash = ?",
      args: [hashToken(token)],
    });
  }
  jar.delete(COOKIE);
}

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const { rows } = await (await db()).execute({
    sql: `select u.id, u.email, u.name, u.role from sessions s
          join users u on u.id = s.user_id
          where s.token_hash = ? and s.expires_at > ?`,
    args: [hashToken(token), Date.now()],
  });
  if (!rows[0]) return null;
  const { id, email, name, role } = rows[0] as unknown as User;
  return { id, email, name, role };
});

/** Every page and every server action must call this (or requireOwner) itself. */
export async function requireUser(): Promise<User> {
  return (await currentUser()) ?? redirect("/login");
}

export async function requireOwner(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/");
  return user;
}

export async function hasUsers(): Promise<boolean> {
  return (await (await db()).execute("select 1 from users limit 1")).rows.length > 0;
}

async function clientIp() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}

/** Limits guesses of passwords and of the setup code, per IP address. */
export async function tooManyFailures(): Promise<boolean> {
  const { rows } = await (await db()).execute({
    sql: "select count(*) as n from login_failures where ip = ? and at > ?",
    args: [await clientIp(), Date.now() - FAILURE_WINDOW_MS],
  });
  return Number(rows[0].n) >= MAX_FAILURES;
}

export async function recordFailure() {
  const now = Date.now();
  await (await db()).batch(
    [
      { sql: "delete from login_failures where at < ?", args: [now - FAILURE_WINDOW_MS] },
      { sql: "insert into login_failures (ip, at) values (?, ?)", args: [await clientIp(), now] },
    ],
    "write",
  );
}
