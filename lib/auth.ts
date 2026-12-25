import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

const COOKIE = "metal_session";
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

export type User = { id: string; email: string; name: string; role: "owner" | "member" };

/** Kept in a short-lived cookie while the visitor is at Google. */
export const FLOW_COOKIE = "metal_sign_in";
export type SignInFlow = { state: string; nonce: string; verifier: string; invite?: string };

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
