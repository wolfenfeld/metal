import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { Shell } from "@/components/shell";
import { createInvite, removeMember, revokeInvite } from "@/lib/actions";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Crew" };

export default async function Crew() {
  const user = await requireOwner();
  const [members, invites] = await (await db()).batch([
    "select id, name, email, role from users order by created_at",
    {
      sql: "select id, label, expires_at from invites where used_at is null and expires_at > ? order by created_at desc",
      args: [Date.now()],
    },
  ]);
  return (
    <Shell user={user} page="crew">
      <h1>Crew</h1>
      <section>
        <h2>Invite someone</h2>
        <ActionForm action={createInvite} submit="Create invite link">
          <label>Who is it for?<input name="label" required maxLength={60} autoComplete="off" /></label>
        </ActionForm>
      </section>
      {invites.rows.length > 0 && (
        <section>
          <h2>Waiting to join</h2>
          <ul className="rows">
            {invites.rows.map((invite) => (
              <li key={String(invite.id)}>
                <span>
                  {String(invite.label)}
                  <small>Expires {new Date(Number(invite.expires_at)).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</small>
                </span>
                <form action={revokeInvite.bind(null, String(invite.id))}>
                  <button className="text-button">Revoke</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2>Members</h2>
        <ul className="rows">
          {members.rows.map((member) => (
            <li key={String(member.id)}>
              <span>{String(member.name)}<small>{String(member.email)}</small></span>
              {member.role === "owner" ? (
                <small>Owner</small>
              ) : (
                <details className="confirm">
                  <summary className="text-button">Remove</summary>
                  <form action={removeMember.bind(null, String(member.id))}>
                    <button className="button danger">Yes, remove</button>
                  </form>
                </details>
              )}
            </li>
          ))}
        </ul>
      </section>
    </Shell>
  );
}
