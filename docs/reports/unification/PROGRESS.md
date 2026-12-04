# Unification — progress

The record of `docs/initiatives/unification/UNIFICATION_PLAN.md`. One line per finished task: date, task, pull request, what was verified and where.

| Date | Task | PR | Verified |
| --- | --- | --- | --- |
| 2026-12-04 | Plan written | this one | Read by the owner in conversation; direction accepted. |
| 2026-12-04 | 0.2 Lighten the process (ADR-207) | #434 | Locally: a probe migration (`select 1;`) failed 14 tests in 14 files before and none after; full Vitest suite, lint and typecheck green. CI: all four jobs passed on #434. After the merge the probe was re-run on `main` (`18a4df72`): 10,892 tests, 0 failed. |
| 2026-12-04 | 0.3 Short living docs | #434 | `STATE.md` and `TODO.md` rewritten; previous text moved whole to `docs/reports/shared/STATE_HISTORY.md`; link and taxonomy guards green locally. |
