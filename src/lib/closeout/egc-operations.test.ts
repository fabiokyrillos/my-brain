import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { accountSignals, classify } from "../../../scripts/verify-egc-cleanup.mjs";

const REPO = resolve(__dirname, "../../..");

describe("EGC-OPERATIONS-002: the cleanup verifier's classifier", () => {
  const noActivity = { egcRows: 0, productRows: 0, scheduledRuns: 0 };

  it("recognises the fixture prefixes the e2e specs actually mint", () => {
    const signals = accountSignals({ email: "codex-entitygraph-abc@example.com" }, noActivity);
    expect(signals.map((entry) => entry.signal)).toContain("known-fixture-prefix");
    expect(signals.map((entry) => entry.signal)).toContain("reserved-domain:example.com");
  });

  it("never reaches likely-fixture on naming alone, however generated the address looks", () => {
    // The guard against the failure in the *other* direction: deleting somebody
    // real because their address looks machine-made. Three naming signals and no
    // behaviour still stops at `possible-fixture`.
    const signals = accountSignals(
      { email: "codex-4f2b8c1d9e0a7b6c5d4e3f2a1b0c9d8e-1690000000@example.test" },
      noActivity,
    );
    expect(signals.filter((entry) => entry.kind === "name").length).toBeGreaterThanOrEqual(3);
    expect(signals.filter((entry) => entry.kind === "behaviour")).toHaveLength(0);
    expect(classify(signals)).toBe("possible-fixture");
  });

  it("catches the account the prefix rule missed, on behaviour rather than on name", () => {
    // The production case recorded in SECURITY.md: an ordinary-looking address,
    // confirmed, abandoned after three minutes, with the hourly heartbeat still
    // running on its behalf for three weeks. Two acceptance artifacts called it
    // a real user because no fixture creator emits that prefix.
    const signals = accountSignals(
      { email: "someone.ordinary@gmail.com" },
      { egcRows: 0, productRows: 0, scheduledRuns: 358 },
    );
    expect(signals.map((entry) => entry.kind)).toContain("behaviour");
    expect(classify(signals)).toBe("possible-fixture");

    // And with one corroborating signal it escalates — which is the whole point
    // of scoring rather than matching.
    const corroborated = accountSignals(
      { email: "someone.ordinary@example.test" },
      { egcRows: 4, productRows: 0, scheduledRuns: 358 },
    );
    expect(classify(corroborated)).toBe("likely-fixture");
  });

  it("leaves a real account with real activity unclassified", () => {
    // The positive control. An owner who writes entries and tasks is never
    // residue, whatever their entity-graph row count.
    const signals = accountSignals(
      { email: "owner@somewhere.example" },
      { egcRows: 12, productRows: 340, scheduledRuns: 500 },
    );
    expect(signals).toEqual([]);
    expect(classify(signals)).toBe("unclassified");
  });

  it("holds no deletion path at all", () => {
    // EGC-OPERATIONS-002 and the loop's own instruction: detection and
    // reporting first; deletion needs a manifest and a human. A verifier that
    // could delete would eventually be pointed at production by a CI job trying
    // to go green.
    const source = readFileSync(join(REPO, "scripts/verify-egc-cleanup.mjs"), "utf8");
    expect(source).not.toMatch(/\.delete\s*\(/);
    expect(source).not.toMatch(/deleteUser/);
    expect(source).not.toMatch(/admin\.auth\.admin\.delete/);
  });
});
