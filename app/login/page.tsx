import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Gate } from "@/components/shell";
import { login } from "@/lib/actions";
import { currentUser, hasUsers } from "@/lib/auth";

export const metadata: Metadata = { title: "Log in" };

export default async function Login() {
  if (await currentUser()) redirect("/");
  if (!(await hasUsers())) redirect("/setup");
  return (
    <Gate heading="Enter the vault">
      <ActionForm action={login} submit="Summon access">
        <label>Email<input name="email" type="email" required autoComplete="username" /></label>
        <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
      </ActionForm>
      <p className="hint">Metal is invite only. Ask the owner for a link.</p>
    </Gate>
  );
}
