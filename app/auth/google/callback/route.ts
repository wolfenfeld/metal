import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { admit } from "@/lib/accounts";
import { FLOW_COOKIE, startSession, type SignInFlow } from "@/lib/auth";
import { callbackUrl, fetchAccount, googleIsConfigured } from "@/lib/google";

export async function GET(request: NextRequest) {
  const redirectUri = callbackUrl(request);
  const go = (path: string) => NextResponse.redirect(new URL(path, redirectUri));

  const jar = await cookies();
  const flow = readFlow(jar.get(FLOW_COOKIE)?.value);
  jar.delete({ name: FLOW_COOKIE, path: "/auth/google" });

  const params = request.nextUrl.searchParams;
  if (params.get("error") === "access_denied") return go("/login");
  const code = params.get("code");
  if (!googleIsConfigured() || !flow || !code || params.get("state") !== flow.state) return go("/login?error=failed");

  try {
    const account = await fetchAccount({ code, redirectUri, nonce: flow.nonce, verifier: flow.verifier });
    if (!account) return go("/login?error=failed");
    const userId = await admit(account, flow.invite);
    if (!userId) return go("/login?error=uninvited");
    await startSession(userId);
    return go("/");
  } catch (error) {
    console.error("Google sign-in failed:", error);
    return go("/login?error=failed");
  }
}

function readFlow(value: string | undefined): SignInFlow | null {
  try {
    const flow = JSON.parse(value ?? "") as Partial<SignInFlow> | null;
    return flow?.state && flow.nonce && flow.verifier ? (flow as SignInFlow) : null;
  } catch {
    return null;
  }
}
