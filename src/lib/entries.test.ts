// The words of the records, on invented days. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { happened, said } from "./entries.ts";

const RECIFE = "America/Recife";

test("when it happened, in the person's own time zone", () => {
  assert.equal(happened("2031-05-06T01:15:00Z", RECIFE), "segunda, 5 de maio de 2031 · 22:15");
  assert.equal(happened("2031-05-10T18:00:00Z", RECIFE), "sábado, 10 de maio de 2031 · 15:00");
  // Noon is what a record without a time is given.
  assert.equal(happened("2031-05-07T15:00:00Z", RECIFE), "quarta, 7 de maio de 2031");
});

test("where and when it was said", () => {
  assert.equal(said("whatsapp", "2031-01-01T02:30:00Z", RECIFE, "2030-12-31"), "pelo WhatsApp · 31 dez, 23:30");
  assert.equal(said("app", "2030-03-04T12:05:00Z", RECIFE, "2031-01-01"), "pela conversa do app · 4 mar 2030, 09:05");
  assert.equal(said("import", "2030-03-04T12:05:00Z", RECIFE, "2031-01-01"), "importado");
});
