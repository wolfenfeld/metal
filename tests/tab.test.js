import assert from "node:assert/strict";
import { test } from "node:test";
import { hasTabContent, hasTabName } from "../js/tab.js";

const bytes = (text) => new TextEncoder().encode(text);

test("recognizes Guitar Pro files by name", () => {
  for (const name of ["a.gp", "a.GP3", "a.gp4", "Simple Man.gp5", "a.gpx"]) assert.ok(hasTabName(name), name);
  for (const name of ["a.pdf", "gp5", "a.gp5.exe", "a.gp6x"]) assert.ok(!hasTabName(name), name);
});

test("recognizes Guitar Pro files by content", () => {
  for (const start of ["\x18FICHIER GUITAR PRO v5.10", "PK\x03\x04", "BCFZ", "BCFS"]) assert.ok(hasTabContent(bytes(start)), start);
  for (const start of ["", "%PDF-1.7", "\0\0\0\0"]) assert.ok(!hasTabContent(bytes(start)), start);
});
