import type { Metadata } from "next";
import Link from "next/link";
import { AccountFields } from "@/components/account-fields";
import { ActionForm } from "@/components/action-form";
import { Gate } from "@/components/shell";
import { acceptInvite } from "@/lib/actions";
import { inviteIsOpen } from "@/lib/invites";

export const metadata: Metadata = { title: "Join" };

export default async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!(await inviteIsOpen(token))) {
    return (
      <Gate heading="This invite is dead">
        <p className="hint">It was already used, revoked or has expired. Ask for a new one.</p>
        <Link href="/login" className="button quiet">Log in</Link>
      </Gate>
    );
  }
  return (
    <Gate heading="Join the crew">
      <ActionForm action={acceptInvite.bind(null, token)} submit="Join">
        <AccountFields />
      </ActionForm>
    </Gate>
  );
}
