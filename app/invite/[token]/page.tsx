import type { Metadata } from "next";
import Link from "next/link";
import { GoogleButton } from "@/components/google-button";
import { Gate } from "@/components/shell";
import { inviteIsOpen } from "@/lib/invites";

export const metadata: Metadata = { title: "Join" };

export default async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!(await inviteIsOpen(token))) {
    return (
      <Gate heading="This invite is dead">
        <p className="hint">It was already used, revoked or has expired. Ask for a new one.</p>
        <Link href="/login" className="button">Log in</Link>
      </Gate>
    );
  }
  return (
    <Gate heading="Join the crew">
      <GoogleButton invite={token} />
      <p className="hint">The invite is tied to the Google account you choose.</p>
    </Gate>
  );
}
