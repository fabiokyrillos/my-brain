/**
 * Phase 2P declaration guard.
 *
 * ## Two postures, and why this file changed rather than being deleted
 *
 * ADR-121 authorized the package and signed its direction, not implementation,
 * and this guard asserted that in both directions: the package is complete and
 * coherent, and nothing that only exists *after* implementation exists yet.
 *
 * **ADR-122 authorized implementation**, so one of those absences had to move —
 * a slice acceptance record is now legal. The file is *flipped*, not relaxed,
 * for the reason Phase 2N's equivalent was inverted at closeout rather than
 * deleted: an absence that nobody asserts is an absence nobody notices
 * disappearing. The matrix, the closing report and any Phase 2P migration stay
 * forbidden, and each is now forbidden *by a decision that names when it stops
 * being forbidden* rather than by the phase not having started.
 *
 * ## The pin this file carries
 *
 * The 87/14 counts, the family sequence and the twelve signed decisions are
 * unchanged and still locked. What is added is the authorization chain itself:
 * ADR-122 must exist, must authorize implementation, and must record that the
 * migration candidate was *evaluated and rejected* rather than left pending.
 * A later slice that wants a migration has to pass through this pin
 * consciously, instead of discovering it the way ADR-121's A13 retarget
 * discovered the 2O guard.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const REPO = join(__dirname, "..", "..", "..");
const read = (relative: string) => readFileSync(join(REPO, relative), "utf8");
const exists = (relative: string) => existsSync(join(REPO, relative));

const PRD = "docs/initiatives/phase-2p/PHASE_2P_PRD.md";
const PLAN = "docs/initiatives/phase-2p/PHASE_2P_IMPLEMENTATION_PLAN.md";
const AUDIT = "docs/reports/phase-2p/PHASE_2P_CURRENT_EXPERIENCE_AUDIT.md";
const GAPS = "docs/reports/phase-2p/PHASE_2P_UX_GAPS_AND_OPPORTUNITIES.md";
const THREATS = "docs/reports/phase-2p/PHASE_2P_THREAT_MODEL.md";
const CONTRACT = "docs/reports/phase-2p/PHASE_2P_TRACEABILITY_CONTRACT.md";
const REQUIRED = [PRD, PLAN, AUDIT, GAPS, THREATS, CONTRACT] as const;

const DECLARATION = /^- \*\*(2P-[A-Z]+-\d{3}):\*\*/gm;
const ids = [...read(PRD).matchAll(DECLARATION)].map((match) => match[1]);
// 86 at ADR-121; 87 since the owner's amendment appended 2P-SETTINGS-008 to
// the end of its family (2026-08-18). No ID was renumbered, reused or removed.
const TOTAL = 87;
const FAMILY_COUNTS: Readonly<Record<string, number>> = {
  FOUNDATION: 7,
  ATTENTION: 8,
  CHAT: 7,
  CAPTURE: 10,
  AUTONOMY: 10,
  SETTINGS: 8,
  PERSON: 4,
  MEMORY: 4,
  RELATION: 4,
  CALENDAR: 5,
  REMINDER: 5,
  MOBILE: 5,
  ACCESS: 5,
  CLOSE: 5,
};

describe("Phase 2P declarations", () => {
  it("carries the complete planning package", () => {
    for (const file of REQUIRED) expect(exists(file), file).toBe(true);
  });

  it("declares 87 unique requirements across fourteen expressible families", () => {
    expect(ids).toHaveLength(TOTAL);
    expect(new Set(ids).size).toBe(TOTAL);
    const families = [...new Set(ids.map((id) => id.split("-")[1]))];
    expect(families).toHaveLength(14);
    for (const family of families) expect(family).toMatch(/^[A-Z]+$/);
    expect(families.sort()).toEqual(Object.keys(FAMILY_COUNTS).sort());
  });

  it("numbers every family from 001 without gaps and locks its count", () => {
    for (const [family, count] of Object.entries(FAMILY_COUNTS)) {
      const numbers = ids
        .filter((id) => id.startsWith(`2P-${family}-`))
        .map((id) => Number(id.slice(id.lastIndexOf("-") + 1)));
      expect(numbers, family).toEqual(Array.from({ length: count }, (_, index) => index + 1));
    }
    expect(Object.values(FAMILY_COUNTS).reduce((sum, count) => sum + count, 0)).toBe(TOTAL);
  });

  it("records all twelve signed product decisions and planning-only authority", () => {
    const prd = read(PRD);
    const decisions = read("docs/DECISIONS.md");
    for (let index = 1; index <= 12; index += 1) {
      expect(prd).toContain(`OD-2P-${index}`);
    }
    expect(decisions).toContain("`OD-2P-1` … `OD-2P-12`");
    expect(decisions).toMatch(/signs all twelve product decisions/i);
    expect(prd).toMatch(/Implementation is not authorized/i);
    expect(decisions).toMatch(/ADR-121 — The owner authorizes Phase 2P planning/);
    // The 87th requirement exists only because the owner authorized it after
    // ADR-121; the count and its authorization must never drift apart.
    expect(decisions).toMatch(/Amendment \(2026-08-18\) — the owner authorizes appending `2P-SETTINGS-008`/);
    expect(decisions).toMatch(/declares 87 requirements/);
  });

  it("records the implementation authorization and what it does not authorize", () => {
    const decisions = read("docs/DECISIONS.md");
    expect(decisions).toMatch(/ADR-122 — The owner authorizes Phase 2P implementation/);
    // ADR-121 deferred implementation to "a separate decision". ADR-122 is that
    // decision, and the two must never be readable as one: 121 still says it
    // authorizes nothing, and 122 still says the migration budget is one
    // conditional allocation rather than an open door.
    expect(decisions).toMatch(/\*\*It authorizes no migration beyond the single conditional allocation named below/);
    expect(decisions).toMatch(/stop condition\*\* requiring a separate owner authorization/);
  });

  it("admits the closeout artifacts now that slice 2P.8 is the slice being written", () => {
    /*
      Flipped, and this is the flip ADR-122 Decision 2 named in advance.

      Until slice 2P.8 these two files were forbidden and this test asserted
      their absence. 2P.8 is the closeout slice, so the same decision that
      forbade them is what now requires them — and asserting absence here would
      forbid the artifact the phase exists to produce.

      **The posture the decision states is unchanged and still asserted**: the
      sentence naming 2P.8 as the boundary must still be in `DECISIONS.md`, so
      the flip cannot be read as the rule having been dropped.
    */
    for (const file of [
      "docs/reports/phase-2p/PHASE_2P_TRACEABILITY_MATRIX.md",
      "docs/reports/phase-2p/PHASE_2P_SLICE_08_ACCEPTANCE.md",
    ]) expect(exists(file), file).toBe(true);
    expect(read("docs/DECISIONS.md")).toMatch(/remain \*\*forbidden until slice 2P\.8\*\*/);

    // And the matrix is generated rather than typed — the same decision's
    // second clause. `phase-2p-traceability.test.ts` is what enforces it byte
    // for byte; this asserts the marker a hand-written file would not carry.
    expect(read("docs/reports/phase-2p/PHASE_2P_TRACEABILITY_MATRIX.md")).toContain(
      "Do not edit by hand. Generated by scripts/generate-phase-2p-traceability.mjs",
    );
  });

  it("records the four decisions the owner signed at closeout, by amendment", () => {
    /*
      Each is asserted by the clause that would be lost if the amendment were
      softened, not by its date — a date matches a mention of it.
    */
    const decisions = read("docs/DECISIONS.md");
    // `2P-ACCESS-003` — the navigation the product uses, and the five prior
    // decisions explicitly not reversed.
    expect(decisions).toMatch(/the five prior decisions are not reversed/);
    // The month's telemetry — refused, and refusal 9 told not to fire on it.
    expect(decisions).toMatch(/must not fire on this\*\*, because what is absent is an event for one orientation/);
    // The reminder repair — authorized, without a migration, reproduce first.
    expect(decisions).toMatch(/authorizes repairing `2P-REMINDER-REVALIDATE-HANG` inside slice 2P\.8/);
    // The count — 72, corrected forward, and no eighty-eighth requirement.
    expect(decisions).toMatch(/\*\*No eighty-eighth requirement is invented\*\*/);
  });

  it("spends exactly the two migrations the owner authorized, by name", () => {
    /*
      Retargeted twice, relaxed neither time, and this is the passage 2P.0 built
      the pin for.

      ADR-122 Decision 3 funded one conditional allocation and Decision 4
      recorded that its condition failed, so before slice 2P.1 the correct
      assertion was "zero". The owner then issued a replacement authorization:
      ONE migration for slice 2P.1, covering the twelve resolution functions
      through a central re-derivation contract, written from nothing.

      ADR-123 then authorized a SECOND, for slice 2P.4 and no other purpose:
      per-category automation policy and calibration, because
      `2P-AUTONOMY-001`, `-003` and `-010` need persisted authority that
      `agent_preferences.autonomy_level` — one global column with no consumer
      and a default nobody chose — cannot carry.

      The list is pinned BY NAME rather than by count, so a second migration
      arriving for the wrong slice fails just as loudly as a third arriving for
      any. **A third is a stop condition**, and this is where it fails.
    */
    const migrations = readdirSync(join(REPO, "supabase/migrations"));
    const phaseMigrations = migrations.filter((name) => /phase[_-]?2p/i.test(name)).sort();
    expect(phaseMigrations).toEqual([
      "202608180098_phase_2p_slice_1_entry_lifecycle_rederivation.sql",
      "202608190099_phase_2p_slice_4_automation_policy_and_calibration.sql",
    ]);
    // The rejected candidate is not copied forward under any name. Unchanged.
    expect(migrations.filter((name) => name.startsWith("202608170098"))).toEqual([]);
    /*
     * Phase 2P's own list above is UNCHANGED and stays pinned at exactly two by
     * name — a third Phase 2P migration is still a stop condition, and still
     * fails here.
     *
     * Only the whole-tree total moves, because Phase 2Q spent the ONE migration
     * ADR-127 Decision 7 allocated (`summaries.citations`, `202608210100`). It
     * is counted explicitly rather than absorbed into a bumped number, so an
     * unattributed migration arriving beside it still fails this line.
     */
    const laterPhase2q = migrations.filter((name) => /phase[_-]?2q/i.test(name));
    expect(laterPhase2q, `Phase 2Q is allocated exactly one migration: ${laterPhase2q.join(", ")}`)
      .toEqual(["202608210100_phase_2q_slice_1_summary_citations.sql"]);
    // Phase 2R spent the ONE migration ADR-132 Decision 8 allocated, named here
    // rather than absorbed into the total, so a SECOND fails on this line and an
    // unattributed one still fails the count below.
    const laterPhase2r = migrations.filter((name) => /phase[_-]?2r/i.test(name));
    expect(laterPhase2r, `Phase 2R is allocated exactly one migration: ${laterPhase2r.join(", ")}`)
      .toEqual(["202608230101_phase_2r_slice_1_reminder_recurrence.sql"]);
    // Phase 2S spent the ONE migration OD-2S-7 A allocated and ADR-138
    // Decision 3 authorized, after this phase closed. Counted explicitly
    // rather than absorbed into a bumped number, so an unattributed
    // migration arriving beside it still fails the total. A SECOND 2S
    // migration is a stop condition and fails here.
    const laterPhase2s = migrations.filter((name) => /phase[_-]?2s/i.test(name));
    expect(laterPhase2s, `Phase 2S is allocated exactly one migration: ${laterPhase2s.join(", ")}`)
      .toHaveLength(1);
    // ADR-144 spent ONE migration after this phase closed, and it belongs to no
    // phase: it is a correction — the heartbeat's reminder notice points at the
    // item rather than the list. Counted in a bucket of its own so an
    // unattributed migration cannot hide inside a bumped number.
    const laterNotifyHeartbeat = migrations.filter(
      (name) => /notify_heartbeat_destination/i.test(name),
    );
    expect(
      laterNotifyHeartbeat,
      `ADR-144 is allocated exactly one migration: ${laterNotifyHeartbeat.join(", ")}`,
    ).toHaveLength(1);
    // Life Brain (ADR-145 Decision 7): three migrations allocated, LB-M1/M2/M3,
    // each one only with the owner's authorization for its PR. A fourth was a
    // stop condition; the owner lifted it for LB-M4 alone (ADR-156, 2026-11-05),
    // so the ceiling is four and a fifth is a stop condition again.
    const laterLifeBrain = migrations.filter((name) => /life_brain_m[1234]_/i.test(name));
    expect(
      laterLifeBrain.length,
      `Life Brain is allocated at most four migrations: ${laterLifeBrain.join(", ")}`,
    ).toBeLessThanOrEqual(4);
    // Life Brain B.7's telemetry migration (ADR-161) is attributed BY NAME rather
    // than folded into the four above, which is this rule's whole point: the
    // `m[1234]` ceiling was a stop condition the owner lifted once, for LB-M4 alone,
    // and this is a FIFTH Life Brain migration authorized separately on 2026-11-06
    // ("pode fazer a migration") to widen the suggestion telemetry enum from two
    // categories to eight. Folding it in would make a four-ceiling read as a
    // five-ceiling and quietly spend an authorization nobody gave.
    const laterLifeBrainB7 = migrations.filter((name) => /life_brain_b7_/i.test(name));
    expect(
      laterLifeBrainB7.length,
      `B.7 is authorized exactly one telemetry migration: ${laterLifeBrainB7.join(", ")}`,
    ).toBeLessThanOrEqual(1);
    // Life Brain B.8 (ADR-163), attributed by name for the same reason: a SIXTH
    // Life Brain migration, authorized separately on 2026-11-09 for the per-day
    // suggestion pick cache and the `source` telemetry property, together.
    const laterLifeBrainB8 = migrations.filter((name) => /life_brain_b8_/i.test(name));
    expect(
      laterLifeBrainB8.length,
      `B.8 is authorized exactly one migration: ${laterLifeBrainB8.join(", ")}`,
    ).toBeLessThanOrEqual(1);
    // Life Brain LB-M5 (ADR-191), attributed by name for the same reason: a SEVENTH
    // Life Brain migration, authorized separately on 2026-11-16, retiring the
    // database's sensitivity writers after ADR-178.
    const laterLifeBrainLbOd7 = migrations.filter((name) => /life_brain_lb_od7_/i.test(name));
    expect(
      laterLifeBrainLbOd7.length,
      `LB-M5 is authorized exactly one migration: ${laterLifeBrainLbOd7.join(", ")}`,
    ).toBeLessThanOrEqual(1);
    // ADR-206: the reminder push dispatcher, one migration the owner
    // authorized on 2026-12-04 ("Sim"), attributed to no phase.
    const laterPushReminderDispatch = migrations.filter((name) => /push_reminder_dispatch/i.test(name));
    expect(
      laterPushReminderDispatch.length,
      `ADR-206 is authorized exactly one migration: ${laterPushReminderDispatch.join(", ")}`,
    ).toBeLessThanOrEqual(1);
    expect(migrations).toHaveLength(
      99 + laterPhase2q.length + laterPhase2r.length + laterPhase2s.length
      + laterNotifyHeartbeat.length + laterLifeBrain.length + laterLifeBrainB7.length + laterLifeBrainB8.length + laterLifeBrainLbOd7.length
      + laterPushReminderDispatch.length,
    );
  });

  it("records the second authorization, and what it still refuses", () => {
    const decisions = read("docs/DECISIONS.md");
    expect(decisions).toMatch(/ADR-123 — The owner authorizes a second Phase 2P migration/);
    // It must stay readable as ONE further migration rather than as an open
    // door — the same property ADR-122's own pin asserts one test above.
    expect(decisions).toMatch(/\*\*A third Phase 2P migration is a stop condition\.\*\*/);
    // And it must not have quietly acquired the things every 2P authorization
    // has refused so far.
    expect(decisions).toMatch(
      /ADR-123[\s\S]*?authorizes no signup change, no rollout change, no BYOK spend, no push work and no successor phase/,
    );
  });

  it("records the candidate as evaluated and rejected, not as pending", () => {
    // Before ADR-122 this asserted the candidate was still merely a candidate.
    // It has now been re-audited, so leaving it "pending" would be the drift:
    // the rejection and its reasons must be recorded where the next slice reads.
    const decisions = read("docs/DECISIONS.md");
    expect(decisions).toContain("202608170098_confirm_entry_interpretation.sql");
    expect(decisions).toMatch(/\*\*not applied and not copied forward\*\*/);
    const record = read("docs/reports/phase-2p/PHASE_2P_SLICE_00_ACCEPTANCE.md");
    expect(record).toContain("codex/fix-needs-attention-confirmation");
    expect(record).toMatch(/registers no undo/i);
    expect(record).toMatch(/partially_processed/);
  });

  it("is not vacuous: every extractor above answers differently on a fixture", () => {
    // An assertion over an empty read passes trivially, and three of the
    // extractors above are regex reads over prose. Each is exercised against a
    // string that must produce the opposite answer.
    expect(DECLARATION.test("")).toBe(false);
    DECLARATION.lastIndex = 0;
    expect([..."- **2P-X-001:** a\n- **2P-X-002:** b".matchAll(DECLARATION)]).toHaveLength(2);
    expect(/ADR-122 — The owner authorizes Phase 2P implementation/.test("ADR-121 — planning")).toBe(false);
    expect(/phase[_-]?2p/i.test("202608170098_confirm_entry_interpretation.sql")).toBe(false);
    expect(/phase[_-]?2p/i.test("202608180098_phase_2p_lifecycle.sql")).toBe(true);
  });
});
