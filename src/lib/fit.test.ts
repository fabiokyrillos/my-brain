import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { compile } from "tailwindcss";

/**
 * A size that stops growing (`fit-body/6`, globals.css) has a rule only when its number is in quarters: with any other
 * Tailwind writes nothing, and says nothing. Each one that the source has is looked for in what Tailwind makes of it.
 */
const SRC = new URL("../", import.meta.url);
const FIT = /\bfit-(?:in-)?[a-z][a-z0-9-]*\/[\d.]*\d/g;

const css = async (names: string[]) => {
  const load = createRequire(import.meta.url);
  const { build } = await compile(readFileSync(new URL("app/globals.css", SRC), "utf8"), {
    base: ".",
    loadStylesheet: async (id, base) => {
      const path = load.resolve(id === "tailwindcss" ? "tailwindcss/index.css" : id);
      return { path, base, content: readFileSync(path, "utf8") };
    },
  });
  return build(names);
};
const without = async (names: string[]) => {
  const made = await css(names);
  return names.filter((name) => !made.includes(`.${name.replace(/[/.]/g, "\\$&")} {`));
};

test("every size that stops growing has a rule", async () => {
  const used = new Set<string>();
  for (const file of readdirSync(SRC, { recursive: true, encoding: "utf8" })) {
    if (/\.tsx?$/.test(file) && !file.endsWith(".test.ts")) for (const name of readFileSync(new URL(file.replaceAll("\\", "/"), SRC), "utf8").match(FIT) ?? []) used.add(name);
  }
  assert.ok(used.size > 10);
  assert.deepEqual(await without([...used]), []);
});

test("one with no rule is found", async () => {
  assert.deepEqual(await without(["fit-body/6", "fit-body/4.6", "fit-in-nav/5", "fit-nav/3.9", "fit-nowhere/5"]), ["fit-body/4.6", "fit-nav/3.9", "fit-nowhere/5"]);
});
