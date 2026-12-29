import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

/**
 * The mark of a ground, "a file is over me", is a `data-…:` variant of its own. One that `globals.css` gives a look to
 * by itself (`[data-over]` is a dialog: it is fixed, and comes in from the foot) would move the ground under the hand,
 * and a file let go then would fall outside.
 */
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const marksOf = (source: string) => [...new Set([...source.matchAll(/\b(data-[a-z-]+):/g)].map((m) => m[1]))];
const styled = (css: string, mark: string) => css.includes(`[${mark}]`);

test("the marks of a ground are no selectors of the style sheet", () => {
  const [css, marks] = [read("../app/globals.css"), marksOf(read("../components/surface.tsx"))];
  assert.ok(marks.includes("data-hovering"));
  assert.deepEqual(marks.filter((mark) => styled(css, mark)), []);
  assert.ok(styled(css, "data-over"), "that of the dialogs is found");
});

test("the area where a file is let go sets the mark that its ground reads", () => {
  assert.match(read("../app/financas/importar/import-flow.tsx"), /data-hovering=\{over \?/);
});
