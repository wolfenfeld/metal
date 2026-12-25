import assert from "node:assert/strict";
import { test } from "node:test";
import { parseYouTubeId, splitVideoTitle } from "../lib/youtube.ts";
import { hashPassword, verifyPassword } from "../lib/password.ts";

const id = "dQw4w9WgXcQ";

test("accepts the usual YouTube link shapes", () => {
  for (const link of [
    `https://www.youtube.com/watch?v=${id}`,
    `https://www.youtube.com/watch?list=PL1&v=${id}&t=42s`,
    `https://m.youtube.com/watch?v=${id}`,
    `https://music.youtube.com/watch?v=${id}`,
    `https://youtu.be/${id}?si=abc`,
    `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/embed/${id}`,
    `youtube.com/watch?v=${id}`,
    `  https://youtu.be/${id}  `,
  ]) assert.equal(parseYouTubeId(link), id, link);
});

test("rejects everything else", () => {
  for (const link of [
    "", "not a link", id,
    `https://evil.com/watch?v=${id}`,
    `https://youtube.com.evil.com/watch?v=${id}`,
    `javascript:alert(1)//youtu.be/${id}`,
    "https://www.youtube.com/watch?v=short",
    "https://www.youtube.com/@metallica",
  ]) assert.equal(parseYouTubeId(link), null, link);
});

test("splits video titles", () => {
  assert.deepEqual(splitVideoTitle("Slayer - Raining Blood (Official Video)", "SlayerVEVO"), { artist: "Slayer", title: "Raining Blood" });
  assert.deepEqual(splitVideoTitle("Painkiller", "Judas Priest - Topic"), { artist: "Judas Priest", title: "Painkiller" });
  assert.deepEqual(splitVideoTitle("Metallica: One [Official Music Video]", "Metallica"), { artist: "Metallica", title: "One" });
});

test("password hashes verify only the right password", async () => {
  const hash = await hashPassword("correct horse");
  assert.equal(await verifyPassword("correct horse", hash), true);
  assert.equal(await verifyPassword("wrong horse", hash), false);
});
