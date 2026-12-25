import { hashToken } from "./auth";
import { db } from "./db";

export async function inviteIsOpen(token: string): Promise<boolean> {
  const { rows } = await (await db()).execute({
    sql: "select 1 from invites where token_hash = ? and used_at is null and expires_at > ?",
    args: [hashToken(token), Date.now()],
  });
  return rows.length > 0;
}
