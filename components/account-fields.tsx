import { MIN_PASSWORD } from "@/lib/password";

export function AccountFields() {
  return (
    <>
      <label>Name<input name="name" required maxLength={60} autoComplete="name" /></label>
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      <label>
        Password (at least {MIN_PASSWORD} characters)
        <input name="password" type="password" required minLength={MIN_PASSWORD} maxLength={200} autoComplete="new-password" />
      </label>
    </>
  );
}
