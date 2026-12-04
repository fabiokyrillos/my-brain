import { readdirSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * The migration chain is strictly ordered and consistently named.
 *
 * This replaces the head-version and count pins the closed phases left in
 * `src/lib/closeout/` (unification task 0.2). It pins no head and no count, so
 * adding a migration needs no edit here. What it refuses is a chain that would
 * apply in a surprising order: a misnamed file, a duplicated or skipped
 * sequence number, a date that goes backwards, or a stray file Supabase would
 * ignore.
 *
 * A name is `YYYYMMDDNNNN_snake_case.sql`: the date the migration was written,
 * then its position in the chain, counted from 0001.
 */

const MIGRATIONS = resolve(__dirname, "../../..", "supabase/migrations");
const NAME = /^(\d{4})(\d{2})(\d{2})(\d{4})_[a-z0-9]+(?:_[a-z0-9]+)*\.sql$/;

/** Every problem with a chain, in order. An empty list is a valid chain. */
function chainProblems(names: readonly string[]): string[] {
  const problems: string[] = [];
  const sorted = [...names].sort();

  sorted.forEach((name, index) => {
    const match = NAME.exec(name);
    if (!match) {
      problems.push(`${name}: not named YYYYMMDDNNNN_snake_case.sql`);
      return;
    }
    const [, year, month, day, sequence] = match;
    const date = `${year}-${month}-${day}`;
    const parsed = new Date(`${date}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
      problems.push(`${name}: ${date} is not a calendar date`);
    }
    // Supabase applies in name order, so a back-dated file sorts earlier and
    // surfaces here as a sequence number out of place.
    const expected = String(index + 1).padStart(4, "0");
    if (sequence !== expected) {
      problems.push(`${name}: sequence ${sequence} where ${expected} was expected`);
    }
  });

  return problems;
}

describe("the migration chain", () => {
  const names = readdirSync(MIGRATIONS);

  it("holds only SQL migrations", () => {
    expect(names.filter((name) => !name.endsWith(".sql"))).toEqual([]);
    expect(names.length).toBeGreaterThan(0);
  });

  it("is strictly ordered and consistently named", () => {
    expect(chainProblems(names)).toEqual([]);
  });
});

describe("the ordering check can fail", () => {
  const valid = [
    "202607160001_phase1_identity.sql",
    "202607160002_backfill_identity.sql",
    "202607170003_next_thing.sql",
  ];

  it("accepts a valid chain", () => {
    expect(chainProblems(valid)).toEqual([]);
  });

  it("refuses a skipped sequence number", () => {
    expect(chainProblems([...valid.slice(0, 2), "202607170004_next_thing.sql"])).toHaveLength(1);
  });

  it("refuses a duplicated sequence number", () => {
    expect(chainProblems([...valid, "202607170003_other_thing.sql"])).not.toEqual([]);
  });

  it("refuses a back-dated migration, which sorts out of its place", () => {
    expect(chainProblems([...valid.slice(0, 2), "202607150003_next_thing.sql"]))
      .toContain("202607150003_next_thing.sql: sequence 0003 where 0001 was expected");
  });

  it("refuses an impossible date", () => {
    expect(chainProblems(["202602300001_bad_day.sql"])).toEqual([
      "202602300001_bad_day.sql: 2026-02-30 is not a calendar date",
    ]);
  });

  it("refuses a name that is not snake case", () => {
    expect(chainProblems(["202607160001_Phase-One.sql"])).toHaveLength(1);
    expect(chainProblems(["20260716001_short.sql"])).toHaveLength(1);
  });
});
