// When a conversation is still open, and the title it gets from its first message. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { openCookie, readOpenCookie, stillOpen, titleOf } from "./talk.ts";

const MINUTE = 60_000;

test("a conversation is still open 29 minutes after its last message, and not after 31", () => {
  assert.equal(stillOpen(0), true);
  assert.equal(stillOpen(29 * MINUTE), true);
  assert.equal(stillOpen(31 * MINUTE), false);
});

test("the device keeps which one is open for as long, and nothing else", () => {
  const id = "0b9f2c1e-1111-4222-8333-444455556666";
  assert.deepEqual(readOpenCookie(openCookie(id, 0), 29 * MINUTE), { id, at: 0 });
  assert.deepEqual(readOpenCookie(openCookie(null, 0), 29 * MINUTE), { id: null, at: 0 });
  assert.equal(readOpenCookie(openCookie(id, 0), 31 * MINUTE), null);
  for (const no of [undefined, "", "nova", `${id}`, "x.1", `${id}.y`]) assert.equal(readOpenCookie(no, 0), null);
});

test("the title is the first message in one line", () => {
  assert.equal(titleOf("  gastei 10\n\nno   café "), "gastei 10 no café");
  const exact = "a".repeat(30) + " " + "b".repeat(29);
  assert.equal(titleOf(exact), exact);
});

test("a long one is cut between two words, or inside a word that is most of it", () => {
  const words = "palavra ".repeat(20);
  const title = titleOf(words);
  assert.ok(title.length <= 61 && title.endsWith("palavra…"), title);
  assert.equal(titleOf("x".repeat(200)), `${"x".repeat(60)}…`);
  assert.equal(titleOf(`${"a".repeat(60)} b`), `${"a".repeat(60)}…`);
  // A flag or a face is never cut in two.
  assert.equal(titleOf("😀".repeat(61)), `${"😀".repeat(60)}…`);
});
