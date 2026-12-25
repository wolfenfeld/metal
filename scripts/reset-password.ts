// Usage: npm run reset-password -- someone@example.com
// Sets a random password, prints it once, and signs that person out everywhere.
import { randomBytes } from "node:crypto";
import { db } from "../lib/db.ts";
import { hashPassword } from "../lib/password.ts";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run reset-password -- someone@example.com");
  process.exit(1);
}
const password = randomBytes(12).toString("base64url");
const client = await db();
const result = await client.execute({
  sql: "update users set password_hash = ? where email = ?",
  args: [await hashPassword(password), email],
});
if (!result.rowsAffected) {
  console.error(`No account for ${email}`);
  process.exit(1);
}
await client.execute({
  sql: "delete from sessions where user_id = (select id from users where email = ?)",
  args: [email],
});
console.log(`New password for ${email}: ${password}`);
