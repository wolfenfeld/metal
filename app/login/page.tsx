import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GoogleButton } from "@/components/google-button";
import { Gate } from "@/components/shell";
import { currentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Log in" };

const ERRORS: Record<string, string> = {
  uninvited: "That Google account isn't on the list. Open your invite link, or ask the owner for one.",
  failed: "Google sign-in didn't work. Try again.",
  setup: "Google sign-in isn't set up on this server yet. See README.md.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  if (await currentUser()) redirect("/");
  const { error } = await searchParams;
  const message = typeof error === "string" && Object.hasOwn(ERRORS, error) ? ERRORS[error] : null;
  return (
    <Gate heading="Enter the vault">
      {message && <p className="error" role="alert">{message}</p>}
      <GoogleButton />
      <p className="hint">Metal is invite only. Ask the owner for a link.</p>
    </Gate>
  );
}
