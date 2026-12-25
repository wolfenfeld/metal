import { createHash } from "node:crypto";

export type GoogleAccount = { sub: string; email: string; name: string };

function credentials() {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  return id && secret ? { id, secret } : null;
}

export const googleIsConfigured = () => credentials() !== null;

/** The address Google sends people back to. It must be registered on the OAuth client. */
export function callbackUrl(request: Request): string {
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  const protocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? url.protocol.replace(":", "");
  return `${protocol}://${host}/auth/google/callback`;
}

export function signInUrl(options: { redirectUri: string; state: string; nonce: string; verifier: string }): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: credentials()!.id,
    redirect_uri: options.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: options.state,
    nonce: options.nonce,
    code_challenge: createHash("sha256").update(options.verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return url.toString();
}

/** Trades the one-time code for the account that signed in. Null when Google refuses it. */
export async function fetchAccount(options: {
  code: string;
  redirectUri: string;
  nonce: string;
  verifier: string;
}): Promise<GoogleAccount | null> {
  const client = credentials()!;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: client.id,
      client_secret: client.secret,
      code: options.code,
      redirect_uri: options.redirectUri,
      code_verifier: options.verifier,
    }),
  });
  const body = (await response.json()) as { id_token?: string; error?: string };
  if (!response.ok || !body.id_token) {
    console.error("Google token exchange failed:", response.status, body.error);
    return null;
  }
  return readIdToken(body.id_token, { clientId: client.id, nonce: options.nonce, now: Date.now() });
}

/**
 * Checks an ID token's claims. The signature is not checked, which is only safe because
 * the token comes straight from Google over HTTPS. Never pass in one received from a browser.
 */
export function readIdToken(
  token: string,
  expected: { clientId: string; nonce: string; now: number },
): GoogleAccount | null {
  let claims: Record<string, unknown>;
  try {
    claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
  } catch {
    return null;
  }
  const valid =
    (claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com") &&
    claims.aud === expected.clientId &&
    claims.nonce === expected.nonce &&
    typeof claims.exp === "number" &&
    claims.exp * 1000 > expected.now &&
    claims.email_verified === true &&
    typeof claims.sub === "string" &&
    typeof claims.email === "string";
  if (!valid) return null;
  const email = (claims.email as string).toLowerCase();
  const name = typeof claims.name === "string" && claims.name.trim() ? claims.name.trim() : email.split("@")[0];
  return { sub: claims.sub as string, email, name: name.slice(0, 60) };
}
