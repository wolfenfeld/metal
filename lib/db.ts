import { mkdirSync } from "node:fs";
import { createClient, type Client } from "@libsql/client";

const SCHEMA = [
  `create table if not exists users (
    id text primary key,
    email text not null unique,
    name text not null,
    password_hash text not null,
    role text not null check (role in ('owner', 'member')),
    created_at integer not null
  )`,
  `create table if not exists sessions (
    token_hash text primary key,
    user_id text not null,
    expires_at integer not null
  )`,
  `create table if not exists invites (
    id text primary key,
    token_hash text not null unique,
    label text not null,
    created_at integer not null,
    expires_at integer not null,
    used_at integer
  )`,
  `create table if not exists songs (
    id text primary key,
    title text not null,
    artist text not null,
    genre text not null default '',
    youtube_id text not null unique,
    notes text not null default '',
    added_by text,
    created_at integer not null
  )`,
  `create table if not exists favorites (
    user_id text not null,
    song_id text not null,
    primary key (user_id, song_id)
  )`,
  `create table if not exists login_failures (
    ip text not null,
    at integer not null
  )`,
];

let ready: Promise<Client> | undefined;

async function connect(): Promise<Client> {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url && process.env.VERCEL) {
    throw new Error("TURSO_DATABASE_URL is not set. See README.md, Deploy.");
  }
  if (!url) mkdirSync("data", { recursive: true });
  const client = createClient({
    url: url || "file:data/metal.db",
    authToken: process.env.TURSO_AUTH_TOKEN || undefined,
  });
  await client.batch(SCHEMA, "write");
  return client;
}

/** Connects once per process, creating missing tables on first use. */
export function db(): Promise<Client> {
  ready ??= connect().catch((error) => {
    ready = undefined;
    throw error;
  });
  return ready;
}
