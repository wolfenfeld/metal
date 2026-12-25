import { randomUUID } from "node:crypto";
import { hashToken } from "./auth";
import { db } from "./db";
import type { GoogleAccount } from "./google";

/**
 * Returns the id of the user for a Google account, creating one only for the owner
 * (OWNER_EMAIL), for an address in ALLOWED_EMAILS, or for someone holding an open invite.
 * Null means they may not come in.
 */
export async function admit(account: GoogleAccount, inviteToken: string | undefined): Promise<string | null> {
  const client = await db();
  const { rows } = await client.execute({
    sql: "select id from users where google_sub = ?",
    args: [account.sub],
  });
  if (rows[0]) return String(rows[0].id);

  const id = randomUUID();
  const now = Date.now();
  if (account.email === process.env.OWNER_EMAIL?.trim().toLowerCase()) {
    const created = await client.execute({
      sql: `insert into users (id, google_sub, email, name, role, created_at)
            select ?, ?, ?, ?, 'owner', ? where not exists (select 1 from users where role = 'owner')`,
      args: [id, account.sub, account.email, account.name, now],
    });
    if (created.rowsAffected) return id;
  }

  const allowed = (process.env.ALLOWED_EMAILS ?? "").split(",").map((email) => email.trim().toLowerCase());
  if (allowed.includes(account.email)) {
    await client.execute({
      sql: `insert into users (id, google_sub, email, name, role, created_at) values (?, ?, ?, ?, 'member', ?)`,
      args: [id, account.sub, account.email, account.name, now],
    });
    return id;
  }

  if (!inviteToken) return null;
  const hash = hashToken(inviteToken);
  // One transaction: the invite is spent if, and only if, the account is created.
  const [created] = await client.batch(
    [
      {
        sql: `insert into users (id, google_sub, email, name, role, created_at)
              select ?, ?, ?, ?, 'member', ?
              where exists (select 1 from invites where token_hash = ? and used_at is null and expires_at > ?)`,
        args: [id, account.sub, account.email, account.name, now, hash, now],
      },
      {
        sql: "update invites set used_at = ? where token_hash = ? and exists (select 1 from users where id = ?)",
        args: [now, hash, id],
      },
    ],
    "write",
  );
  return created.rowsAffected ? id : null;
}
