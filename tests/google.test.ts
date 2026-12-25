import assert from "node:assert/strict";
import { test } from "node:test";
import { callbackUrl, readIdToken } from "../lib/google.ts";

const now = 1_800_000_000_000;
const expected = { clientId: "client", nonce: "nonce", now };
const good = {
  iss: "https://accounts.google.com", aud: "client", nonce: "nonce", exp: now / 1000 + 60,
  sub: "123", email: "Fan@Example.com", email_verified: true, name: "Fan",
};
const token = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;

test("reads a valid ID token", () => {
  assert.deepEqual(readIdToken(token(good), expected), { sub: "123", email: "fan@example.com", name: "Fan" });
  assert.equal(readIdToken(token({ ...good, name: undefined }), expected)?.name, "fan");
});

test("rejects ID tokens that fail any check", () => {
  for (const change of [
    { iss: "https://evil.com" }, { aud: "other" }, { nonce: "other" }, { nonce: undefined },
    { exp: now / 1000 - 1 }, { exp: undefined }, { email_verified: false }, { email_verified: "true" }, { sub: undefined },
  ]) assert.equal(readIdToken(token({ ...good, ...change }), expected), null, JSON.stringify(change));
  assert.equal(readIdToken("garbage", expected), null);
});

test("builds the callback address behind a proxy", () => {
  const request = new Request("http://internal:3000/auth/google", {
    headers: { host: "metal.example.com", "x-forwarded-proto": "https" },
  });
  assert.equal(callbackUrl(request), "https://metal.example.com/auth/google/callback");
});
