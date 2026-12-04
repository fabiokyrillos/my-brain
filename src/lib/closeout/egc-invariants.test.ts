import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Entity Graph Completion — the invariants, asserted mechanically.
 *
 * `EGC-INVARIANT-001` is the initiative's central claim: **the entity graph the
 * product already stores becomes reachable by its owner with no migration.** That
 * claim is worth exactly as much as the thing enforcing it, and prose enforces
 * nothing. This file is `G-0.3`, and it exists *before* the first product commit
 * for the reason `PHASE_2F_PROPOSAL.md` §15 gives: a gate written after the work
 * it governs is a description, not a check.
 *
 * The risk it answers is named in the PRD's own risk register as R1 — that a
 * "small" schema addition creeps in mid-slice (an `archived` flag, a display
 * order) and the initiative's central claim quietly stops being true. A reviewer
 * reading three slices of diffs would not reliably catch it.
 *
 * The moving chain-head pin that used to live here is gone (unification task
 * 0.2): a new migration no longer edits this file. What stays is the historical
 * claim, bounded by two versions that never move.
 */

const REPO = resolve(__dirname, "../../..");

/** The head at Entity Graph Completion's close. Historical; nothing changes it. */
const EGC_FINAL_HEAD = "202607310064";

/**
 * The first migration added after Entity Graph Completion closed. Also
 * historical: a migration back-dated into the gap between the two fails.
 */
const FIRST_POST_EGC_MIGRATION = "202608010065";

function migrationVersions(): string[] {
  return readdirSync(join(REPO, "supabase/migrations"))
    .filter((name) => name.endsWith(".sql"))
    .map((name) => name.slice(0, 12))
    .filter((version) => /^\d{12}$/.test(version))
    .sort();
}

describe("EGC-INVARIANT-001: Entity Graph Completion added no migration", () => {
  it("keeps Entity Graph Completion's own claim mechanical after the chain moved on", () => {
    // Both boundary versions are still in the chain, and nothing sits strictly
    // between them. A migration added by EGC would have to occupy that gap.
    const versions = migrationVersions();

    expect(versions, "EGC's final head must still be in the chain").toContain(EGC_FINAL_HEAD);
    expect(versions, "the first post-EGC migration must still be in the chain").toContain(
      FIRST_POST_EGC_MIGRATION,
    );

    expect(
      versions.filter(
        (version) => version > EGC_FINAL_HEAD && version < FIRST_POST_EGC_MIGRATION,
      ),
      "a migration sits between Entity Graph Completion's close and the first "
        + "migration added after it, so EGC's zero-migration claim is no longer true",
    ).toEqual([]);
  });
});

/**
 * Every `.ts`/`.tsx` under `src/`, excluding tests.
 *
 * Tests are excluded because a test *names* a table in a stub and would count as
 * a writer under any textual rule, which would make the inventory below unable
 * to distinguish a second write path from its own coverage.
 */
function sourceFiles(directory = join(REPO, "src")): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      found.push(...sourceFiles(path));
      continue;
    }
    if (!/\.tsx?$/.test(entry) || /\.test\.tsx?$/.test(entry)) continue;
    found.push(path);
  }
  return found;
}

/**
 * The modules that reach a write method through `.from("<table>")`.
 *
 * The window is deliberately generous — a PostgREST write is
 * `.from(t).insert(…)` or `.from(t).update(…)`, sometimes with an intervening
 * newline and indentation — and the reads this repository performs
 * (`.select(...).eq(...).maybeSingle()`) never contain one of these tokens, so a
 * generous window over-reports nothing in practice. Over-reporting would be the
 * safe direction anyway: it fails the exact-set assertion and asks a human.
 */
/**
 * Every source file, read **once**.
 *
 * `writersOf` is called four times, and it used to redo the whole recursive
 * `readdirSync`/`statSync` walk plus a `readFileSync` of every `.ts`/`.tsx`
 * file on each call. On Windows under full-suite parallel load that pushed a
 * single call past vitest's **5 s default timeout** — one call was measured at
 * 5242 ms — so the file passed 9/9 in isolation and intermittently failed in a
 * full run. Exactly the shape of the `project-key-guard.test.ts` flake fixed in
 * the same session: **the time was going into I/O, not into the property under
 * test.**
 *
 * Memoised lazily rather than at import, so a file that never calls it pays
 * nothing. This changes no assertion: the same paths, the same contents, the
 * same regex. ADR-090 makes a flake a defect with an owner, so it is fixed at
 * its cause instead of being absorbed by a rerun.
 */
let sourceCache: ReadonlyArray<{ path: string; source: string }> | null = null;

function sourcesOnce(): ReadonlyArray<{ path: string; source: string }> {
  sourceCache ??= sourceFiles().map((path) => ({ path, source: readFileSync(path, "utf8") }));
  return sourceCache;
}

function writersOf(table: string): string[] {
  const writers = new Set<string>();
  const anchor = new RegExp(`\\.from\\(\\s*["']${table}["']\\s*\\)`, "g");

  for (const { path, source } of sourcesOnce()) {
    for (const match of source.matchAll(anchor)) {
      const window = source.slice(match.index ?? 0, (match.index ?? 0) + 260);
      if (/\.(insert|update|upsert|delete)\s*\(/.test(window)) {
        writers.add(relative(REPO, path).replace(/\\/g, "/"));
      }
    }
  }
  return [...writers].sort();
}

/**
 * EGC-ASSOC-003 and PRD risk R3: one application writer per relationship table.
 *
 * Asserted as an **exact set in both directions**, which is the part that
 * matters. "The expected module is among the writers" would pass with a second
 * path beside it — and a second path is precisely how a soft-end contract
 * acquires a hard delete on the surface that forgot about it. The Person page
 * and the Project page associate the same row, so the temptation to give each
 * its own writer is real and the PRD names it as a medium-likelihood risk.
 */
describe("EGC-ASSOC-003: one application writer per relationship table", () => {
  const expected: Readonly<Record<string, string>> = {
    person_relationships: "src/features/entities/relationships.ts",
    person_contexts: "src/features/entities/associations.ts",
    person_projects: "src/features/entities/associations.ts",
  };

  for (const [table, module] of Object.entries(expected)) {
    it(`is written by ${module} and by nothing else: ${table}`, () => {
      expect(
        writersOf(table),
        `${table} has more than one application write path, or has moved. `
          + "EGC-ASSOC-003 requires exactly one contract per table: the Person and "
          + "Project surfaces both call the same module, and neither owns a private "
          + "path. If this is a deliberate move, update the expectation here in the "
          + "same commit.",
      ).toEqual([module]);
    });
  }

  it("detects a writer at all, so the assertion above is not vacuous", () => {
    // If the anchor regex ever stopped matching — a rename, a formatting change,
    // a different client shape — every assertion above would pass with an empty
    // set and the invariant would be silently unguarded. This is the control.
    expect(writersOf("person_relationships").length).toBe(1);
    expect(writersOf("organizations")).toContain("src/features/entities/actions.ts");
  });

  it("has no delete path on any of the three, because ending is not deleting", () => {
    // EGC-DEC-2 and EGC-REL-007. Soft-end is the contract: `valid_until` is set
    // and the row survives, which is what lets the product still hold "we were
    // married until 2019". A `.delete()` anywhere on these tables would make
    // that contract a suggestion.
    for (const table of Object.keys(expected)) {
      const anchor = new RegExp(`\\.from\\(\\s*["']${table}["']\\s*\\)`, "g");
      for (const path of sourceFiles()) {
        const source = readFileSync(path, "utf8");
        for (const match of source.matchAll(anchor)) {
          const window = source.slice(match.index ?? 0, (match.index ?? 0) + 260);
          expect(
            /\.delete\s*\(/.test(window),
            `${relative(REPO, path)} deletes from ${table}`,
          ).toBe(false);
        }
      }
    }
  });
});

describe("EGC-INVARIANT-003: Phase 2F's write-path invariant is untouched", () => {
  it("keeps the direct-write guard present, so EGC cannot silently become its exception", () => {
    // The guard itself asserts the allowlists; this asserts the guard still
    // exists to do so. Deleting it would make `tasks` writable with a green
    // suite, which is the one failure mode the guard cannot report about itself.
    const guards = readdirSync(join(REPO, "src/lib/supabase"));
    expect(guards).toContain("direct-write-guard.test.ts");
  });
});
