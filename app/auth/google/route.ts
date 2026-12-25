import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { FLOW_COOKIE, newToken, type SignInFlow } from "@/lib/auth";
import { callbackUrl, googleIsConfigured, signInUrl } from "@/lib/google";

/** Sends the visitor to Google, remembering what to check when they return. */
export async function GET(request: NextRequest) {
  const redirectUri = callbackUrl(request);
  if (!googleIsConfigured()) return NextResponse.redirect(new URL("/login?error=setup", redirectUri));

  const flow: SignInFlow = {
    state: newToken(),
    nonce: newToken(),
    verifier: newToken(),
    invite: request.nextUrl.searchParams.get("invite")?.slice(0, 100) || undefined,
  };
  (await cookies()).set(FLOW_COOKIE, JSON.stringify(flow), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/auth/google",
    maxAge: 10 * 60,
  });
  return NextResponse.redirect(signInUrl({ redirectUri, ...flow }));
}
