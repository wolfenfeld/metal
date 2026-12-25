"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import type { FormState } from "@/lib/actions";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submit: string;
  children: ReactNode;
};

export function ActionForm({ action, submit, children }: Props) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <form
      className="form"
      action={run}
      onSubmit={(event) => {
        // Submitting by hand keeps what was typed; React clears a form after its action runs.
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => run(data));
      }}
    >
      {children}
      {state.error && <p className="error" role="alert">{state.error}</p>}
      <button className="button" disabled={pending}>{pending ? "Working…" : submit}</button>
      {state.inviteToken && <InviteLink token={state.inviteToken} />}
    </form>
  );
}

function InviteLink({ token }: { token: string }) {
  const link = `${window.location.origin}/invite/${token}`;
  return (
    <div className="invite-link">
      <label htmlFor="invite-link">Send this link. It is shown only once and works for one person, for 7 days.</label>
      <input id="invite-link" readOnly value={link} onFocus={(event) => event.target.select()} />
      <button
        type="button"
        className="button quiet"
        onClick={async (event) => {
          const button = event.currentTarget;
          try {
            await navigator.clipboard.writeText(link);
            button.textContent = "Copied";
          } catch {
            button.textContent = "Select the link and copy it";
          }
        }}
      >
        Copy link
      </button>
    </div>
  );
}
