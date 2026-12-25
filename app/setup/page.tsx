import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountFields } from "@/components/account-fields";
import { ActionForm } from "@/components/action-form";
import { Gate } from "@/components/shell";
import { setup } from "@/lib/actions";
import { hasUsers } from "@/lib/auth";

export const metadata: Metadata = { title: "Set up" };
export const dynamic = "force-dynamic";

export default async function Setup() {
  if (await hasUsers()) redirect("/login");
  return (
    <Gate heading="Create the owner account">
      <ActionForm action={setup} submit="Create account">
        <label>
          Setup code (SETUP_CODE on the server)
          <input name="code" required autoComplete="off" autoCapitalize="none" />
        </label>
        <AccountFields />
      </ActionForm>
    </Gate>
  );
}
