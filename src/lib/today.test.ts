import assert from "node:assert/strict";
import { test } from "node:test";
import { type Dated, type Thing, dayNamed, headDay, inDays, inOrder, nearestTrip, sunOf, tripTile, tripWords, turnOf, whenOf } from "./today.ts";

const thing = (kind: Thing["kind"], title: string, late = 0, time?: string): Thing => ({ kind, key: title, title, late, time });

test("the longest late first, then the hours, the chores and the dates", () => {
  const all = [
    thing("date", "Aniversário"),
    thing("chore", "Varrer"),
    thing("chore", "Lixo", 1),
    thing("reminder", "Noite", 0, "23:30"),
    thing("reminder", "Manhã", 0, "07:30"),
    thing("reminder", "Nota", 2, "11:00"),
    thing("chore", "Regar", 9),
    thing("reminder", "Conta", 1, "09:00"),
    thing("chore", "Banheiro"),
    thing("demand", "Planilha", 4),
    thing("demand", "Orçamento"),
  ];
  assert.deepEqual(inOrder(all).map((t) => t.title), ["Regar", "Planilha", "Nota", "Conta", "Lixo", "Manhã", "Noite", "Banheiro", "Varrer", "Orçamento", "Aniversário"]);
});

test("a chore with no turn known is of who looks", () => {
  const turn = { member_id: "o", display_name: "Otávio" };
  assert.equal(turnOf(undefined, "h"), null);
  assert.equal(turnOf(turn, "o"), null);
  assert.deepEqual(turnOf(turn, "h"), { id: "o", name: "Otávio" });
});

test("what a line says at its right", () => {
  assert.deepEqual(whenOf({ late: 1, time: "11:00" }), { words: "ontem", tone: "warning", passed: false });
  assert.deepEqual(whenOf({ late: 9 }), { words: "há 9 dias", tone: "danger", passed: false });
  assert.deepEqual(whenOf({ late: 0 }), { words: null, tone: "quiet", passed: false });
  assert.deepEqual(whenOf({ late: 0, time: "23:30" }), { words: "23:30", tone: "quiet", passed: false });
  assert.deepEqual(whenOf({ late: 0, time: "07:30" }, "warning"), { words: "07:30", tone: "warning", passed: true });
});

const TODAY = "2026-12-31";
const on = (kind: Thing["kind"], title: string, day: string, time?: string): Dated & { who?: string } => ({ kind, key: title, title, on: day, time });
const titles = (days: { things: { title: string }[] }[]) => days.map((d) => d.things.map((t) => t.title));

test("each thing on its day: what is late is of today, the seventh day is here and the eighth is not", () => {
  const days = inDays(
    [
      on("reminder", "Encanador", "2026-12-30", "09:00"),
      on("demand", "Auditoria", "2026-12-22"),
      on("chore", "Regar", TODAY),
      on("reminder", "Portaria", TODAY, "18:00"),
      on("reminder", "Cedo", TODAY, "08:00"),
      on("demand", "Relatório", TODAY),
      on("date", "Aniversário", TODAY),
      on("expiry", "Seguro", TODAY),
      on("expiry", "Passaporte", "2026-06-01"),
      on("chore", "Sala", "2027-01-01"),
      on("expiry", "Extintor", "2027-01-06"),
      on("chore", "Oitavo dia", "2027-01-07"),
    ],
    TODAY,
  );
  assert.deepEqual(days.map((d) => d.date), ["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05", "2027-01-06"]);
  assert.deepEqual(titles(days), [["Auditoria", "Encanador", "Cedo", "Portaria", "Regar", "Relatório", "Aniversário", "Passaporte", "Seguro"], ["Sala"], [], [], [], [], ["Extintor"]]);
  assert.deepEqual(days[0].things.map((t) => t.late), [9, 1, 0, 0, 0, 0, 0, 213, 0]);
});

test("a day that turns while the page is open: what was of today is late, and the strip goes on", () => {
  const things = [on("reminder", "Portaria", TODAY, "18:00"), on("chore", "Sala", "2027-01-01"), on("chore", "Oitavo dia", "2027-01-07")];
  const days = inDays(things, "2027-01-01");
  assert.deepEqual(titles(days), [["Portaria", "Sala"], [], [], [], [], [], ["Oitavo dia"]]);
  assert.equal(days[0].things[0].late, 1);
});

test("what comes with a thing stays with it, as whose a chore is", () => {
  const [, tomorrow] = inDays([{ ...on("chore", "Sala", "2027-01-01"), who: "Otávio" }], TODAY);
  assert.equal(tomorrow.things[0].who, "Otávio");
});

test("what the strip says of a day", () => {
  assert.deepEqual(dayNamed(TODAY, TODAY, 1), { short: "hoje", number: 31, long: "hoje, 31 de dezembro", said: "hoje, 31 de dezembro, 1 coisa" });
  assert.deepEqual(dayNamed("2027-01-02", TODAY, 0), { short: "sáb", number: 2, long: "sábado, 2 de janeiro", said: "sábado, 2 de janeiro, nada marcado" });
  assert.equal(headDay(TODAY), "quinta, 31 de dezembro");
  assert.equal(headDay("2027-01-02"), "sábado, 2 de janeiro");
});

test("the sun is as high as what is done of the day", () => {
  assert.deepEqual(sunOf(0, 0), { share: 1, whole: false, said: "Nada para hoje" });
  assert.deepEqual(sunOf(0, 5), { share: 0, whole: false, said: "0 de 5 feitas" });
  assert.deepEqual(sunOf(2, 3), { share: 0.4, whole: false, said: "2 de 5 feitas" });
  assert.deepEqual(sunOf(5, 0), { share: 1, whole: true, said: "5 de 5 feitas" });
  // One of them put back.
  assert.deepEqual(sunOf(4, 1), { share: 0.8, whole: false, said: "4 de 5 feitas" });
  assert.equal(sunOf(1, 0).said, "1 de 1 feita");
});

const trip = (title: string, more: object = {}) => ({ trip_id: title, title, starts_on: "2027-01-15", ends_on: "2027-01-26", status: "upcoming", days_until: 18, ...more });

test("the trip under way, or the next one, in thirty days or less", () => {
  assert.equal(nearestTrip([trip("a", { days_until: 31 }), trip("b", { status: "past", days_until: -40 }), trip("c", { status: "undated", days_until: null })]), null);
  assert.equal(nearestTrip([trip("a", { days_until: 30 })])?.title, "a");
  assert.equal(nearestTrip([trip("a"), trip("b", { days_until: 3 })])?.title, "b");
  assert.equal(nearestTrip([trip("b", { days_until: 3 }), trip("a", { status: "ongoing", days_until: -2 })])?.title, "a");
});

test("how far a trip is", () => {
  assert.deepEqual(tripWords(trip("a"), "2026-12-28"), { days: 18 });
  assert.deepEqual(tripWords(trip("a", { days_until: 1 }), "2027-01-14"), { when: "é amanhã" });
  assert.deepEqual(tripWords(trip("a", { status: "ongoing" }), "2027-01-17"), { when: "hoje é o 3º dia" });
});

test("what the tile of a trip says", () => {
  assert.deepEqual(tripTile(trip("a"), "2026-12-28"), { figure: "18", unit: "dias", said: "Faltam 18 dias" });
  assert.deepEqual(tripTile(trip("a", { days_until: 1 }), "2027-01-14"), { figure: "amanhã", said: "É amanhã" });
  assert.deepEqual(tripTile(trip("a", { status: "ongoing" }), "2027-01-15"), { figure: "1º", unit: "dia", said: "Hoje é o 1º dia" });
});
