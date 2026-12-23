// The version of the app and its changelog say the same (VERSIONING.md). Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isHigher, releasesIn, sizeOfStep } from "./releases.ts";
import { isDate } from "./time.ts";

const read = (name: string) => readFileSync(new URL(`../../${name}`, import.meta.url), "utf8");

test("the changelog follows the rules of the versions", () => {
  const changelog = read("CHANGELOG.md");
  const releases = releasesIn(changelog);
  // Whatever is not a version, one of the three sizes and a date, then a name, then lines, was left out by the reading.
  const again = releases.map((r) => [`## ${r.version} · ${r.size} · ${r.date}`, r.name, ...r.lines.map((l) => `- ${l}`)].filter((l) => l !== null).join("\n"));
  assert.equal(`${again.join("\n\n")}\n`, changelog.slice(changelog.indexOf("\n## ") + 1));
  assert.equal(releases[0].version, JSON.parse(read("package.json")).version);
  releases.forEach((r, i) => {
    const below = releases[i + 1]?.version ?? "0.0.0";
    assert.ok(isDate(r.date), `${r.version}: ${r.date} is not a date`);
    assert.ok(r.lines.length > 0, `${r.version} says nothing`);
    assert.ok(isHigher(r.version, below), `${r.version} stands above ${below}`);
    assert.equal(r.size, sizeOfStep(below, r.version), `the size of ${r.version}, after ${below}`);
  });
});

test("the size of a step is that of the number that moved, with the rest back at 0", () => {
  assert.equal(sizeOfStep("2.22.0", "2.22.1"), "pequena");
  assert.equal(sizeOfStep("2.22.1", "2.23.0"), "média");
  assert.equal(sizeOfStep("2.23.4", "3.0.0"), "grande");
  assert.equal(sizeOfStep("2.22.1", "2.23.1"), null);
  assert.equal(sizeOfStep("2.22.1", "3.1.0"), null);
  assert.equal(sizeOfStep("2.22.0", "2.22.0"), null);
  assert.equal(sizeOfStep("2.22.0", "2.21.0"), null);
  assert.ok(isHigher("2.10.0", "2.9.1") && !isHigher("2.9.1", "2.10.0") && !isHigher("2.9.1", "2.9.1"));
});
