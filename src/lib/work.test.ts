import assert from "node:assert/strict";
import { test } from "node:test";
import { type Company, type Overview, type WorkPerson, askedWords, byMonth, cameOut, cardLine, cleanAliases, companiesNamed, decide, draftsOf, dueLong, dueShort, isCalled, isRole, itemTitle, losesName, meetingParts, noteHref, openGroups, peopleNamed, personLabel, placeOf, whatGoes, workHref } from "./work.ts";

const TODAY = "2026-12-28"; // a Monday
const TZ = "America/Recife";
const company = (id: string, name: string, aliases: string[] = [], ended_on: string | null = null): Company => ({ id, name, aliases, ended_on });
const person = (id: string, name: string, company_id: string | null = null, relation: string | null = null): WorkPerson => ({ id, name, company_id, relation });

const NAUTICA = company("n", "Náutica", ["Estaleiro"]);
const ACO = company("a", "Aço Norte");
const BOTH = [NAUTICA, ACO];
const MARINA = person("m", "Marina", "n", "gerente");
const TOMAS = person("t", "Tomás", "a", "gerente");
const RUI = person("r", "Rui", "n");
const ROSA = person("ro", "Rosa Lima", "a", "coordenadora de TI");
const ROSANA = person("rs", "Rosana", "n");
const PEOPLE = [MARINA, TOMAS, RUI, ROSA, ROSANA];
const ids = (list: { id: string }[]) => list.map((x) => x.id).join(" ");

test("a company is found by any of its names, as a voice has them", () => {
  for (const said of ["náutica", "nautica", "a Náutica", "na nautica", "ESTALEIRO"]) assert.equal(ids(companiesNamed(BOTH, said)), "n", said);
  assert.equal(ids(companiesNamed(BOTH, "aço")), "a");
  assert.equal(ids(companiesNamed(BOTH, "aço sul")), "");
  assert.equal(ids(companiesNamed(BOTH, "naut")), "");
  assert.equal(ids(companiesNamed([ACO, company("s", "Aço Sul")], "aço")), "a s");
  assert.equal(isCalled(ACO, "aço"), false);
});

test("a person is found by a whole word of the name, never by one that sounds alike", () => {
  assert.equal(ids(peopleNamed(PEOPLE, BOTH, "rosa")), "ro");
  assert.equal(ids(peopleNamed(PEOPLE, BOTH, "a rosana")), "rs");
  assert.equal(ids(peopleNamed(PEOPLE, BOTH, "tomas")), "t");
  assert.equal(ids(peopleNamed(PEOPLE, BOTH, "Marina Souza")), "");
  const two = [...PEOPLE, person("m2", "Marina Souza", "a")];
  assert.equal(ids(peopleNamed(two, BOTH, "marina")), "m m2");
  assert.equal(ids(peopleNamed(two, BOTH, "marina", "a")), "m2");
  assert.equal(ids(peopleNamed(two, BOTH, personLabel(MARINA, BOTH))), "m");
});

test("a role is the person who has it, in the company in question", () => {
  for (const said of ["meu gerente", "minha gerente", "o gerente"]) assert.equal(ids(peopleNamed(PEOPLE, BOTH, said)), "m t", said);
  assert.equal(ids(peopleNamed(PEOPLE, BOTH, "meu gerente", "a")), "t");
  assert.equal(ids(peopleNamed(PEOPLE, BOTH, "o coordenador")), "ro");
  assert.equal(ids(peopleNamed(PEOPLE, BOTH, "a coordenadora de TI")), "ro");
  // Not the one of the other company.
  assert.equal(ids(peopleNamed(PEOPLE, BOTH, "a coordenadora", "n")), "");
  assert.equal(ids(peopleNamed(PEOPLE, BOTH, "meu diretor")), "");
  assert.deepEqual(["meu chefe", "a chefa", "minha sócia", "Marina", "a Rosa", "Helena"].map(isRole), [true, true, true, false, false, false]);
});

test("the company: named, then of the person, then of the page, then the only one; else it asks", () => {
  const said = (c: Company) => ({ company: c, from: "said" as const });
  const talk = (c: Company) => ({ company: c, from: "talk" as const });
  assert.deepEqual(decide(BOTH, said(ACO), "said", []), { company: ACO, by: "said" });
  assert.deepEqual(decide(BOTH, null, null, [MARINA, RUI]), { company: NAUTICA, by: "person" });
  assert.deepEqual(decide(BOTH, talk(ACO), "talk", []), { company: ACO, by: "talk" });
  assert.deepEqual(decide([NAUTICA], null, null, []), { company: NAUTICA, by: "only" });
  assert.deepEqual(decide([NAUTICA, company("x", "Antiga", [], "2025-01-01")], null, null, []), { company: NAUTICA, by: "only" });
  assert.deepEqual(decide(BOTH, null, null, []), { ask: BOTH });
  assert.deepEqual(decide(BOTH, null, null, [person("h", "Helena")]), { ask: BOTH });
  // Two that were said disagree.
  assert.deepEqual(decide(BOTH, said(ACO), "said", [MARINA]), { ask: [ACO, NAUTICA] });
  assert.deepEqual(decide(BOTH, null, null, [MARINA, TOMAS]), { ask: [NAUTICA, ACO] });
  // What was said wins over the page, and the answer over everything.
  assert.deepEqual(decide(BOTH, talk(ACO), "talk", [MARINA]), { company: NAUTICA, by: "person" });
  assert.deepEqual(decide(BOTH, { company: ACO, from: "answer" }, "answer", [MARINA]), { company: ACO, by: "said" });
  assert.deepEqual(decide(BOTH, null, "none", [MARINA]), { company: null, by: "none" });
  assert.deepEqual(decide([], null, null, []), { company: null, by: "none" });
});

test("the other names are kept once, and never the name itself", () => {
  assert.deepEqual(cleanAliases([" Estaleiro ", "estaleiro", "NÁUTICA", "", "Naval  Sul"], "Náutica"), ["Estaleiro", "Naval Sul"]);
  assert.equal(cleanAliases(Array.from({ length: 14 }, (_, i) => `Nome ${i}`), "X").length, 10);
});

test("the words of a row", () => {
  const row = { kind: "request" as const, asker: "Marina", company: "Náutica" };
  assert.equal(askedWords(row), "Marina · Náutica");
  assert.equal(askedWords(row, true), "Marina");
  assert.equal(askedWords({ ...row, kind: "commitment" }), "Você prometeu · Náutica");
  assert.equal(askedWords({ kind: "request", asker: null, company: null }), "Sem empresa");
  assert.deepEqual(["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2027-01-01", "2027-01-04"].map((d) => dueShort(d, TODAY)), ["há 2 dias", "ontem", "hoje", "amanhã", "sex, 1 jan", "seg, 4 jan"]);
  assert.equal(dueShort("2027-12-20", TODAY), "seg, 20 dez 2027");
  assert.equal(dueLong("2026-12-29", TODAY), "até 29 de dezembro, amanhã");
  assert.equal(itemTitle({ summary: null, raw_text: " Revisar os custos " }), "Revisar os custos");
});

test("what is open, in its parts", () => {
  const items = ["2026-12-20", "2026-12-28", "2026-12-29", null].map((due_on) => ({ due_on }));
  assert.deepEqual(openGroups(items, TODAY).map((g) => [g.name, g.items.length]), [["Atrasadas", 1], ["Hoje", 1], ["Próximas", 1], ["Sem data", 1]]);
  assert.deepEqual(openGroups([{ due_on: null }], TODAY).map((g) => g.name), ["Sem data"]);
});

test("the line of a company: what is late, else what is for today, else its last meeting", () => {
  const o: Overview = { company_id: "n", company: "Náutica", ended_on: null, open: 5, late: 2, today: 1, soon: 0, last_meeting: "2026-12-27T15:00:00Z" };
  assert.deepEqual(cardLine(o, TODAY, TZ), { late: true, text: "2 atrasadas" });
  assert.deepEqual(cardLine({ ...o, late: 0, today: 2 }, TODAY, TZ), { late: false, text: "2 para hoje" });
  assert.deepEqual(cardLine({ ...o, late: 0, today: 0 }, TODAY, TZ), { late: false, text: "Reunião ontem" });
  assert.deepEqual(cardLine({ ...o, late: 0, today: 0, last_meeting: null }, TODAY, TZ), { late: false, text: "Nenhuma reunião ainda" });
});

test("what came out of a meeting, and the parts of its page", () => {
  assert.equal(cameOut(["request", "commitment", "decision"]), "2 demandas · 1 decisão");
  assert.equal(cameOut(["note"]), "1 anotação");
  assert.equal(cameOut([]), "Só o que você contou");
  const kinds = ["fact", "decision", "request", "commitment", "idea"] as const;
  assert.deepEqual(meetingParts(kinds.map((kind) => ({ kind }))).map((p) => [p.name, p.items.length]), [["O que me pediram", 1], ["O que prometi", 1], ["O que decidimos", 1], ["Outras anotações", 2]]);
});

test("the meetings by month, with the year when it is not this one", () => {
  const at = ["2026-12-20T15:00:00Z", "2026-12-01T02:00:00Z", "2025-11-03T15:00:00Z"].map((occurred_at) => ({ occurred_at }));
  assert.deepEqual(byMonth(at, TODAY, TZ).map((m) => m.name), ["Dezembro", "Novembro", "Novembro de 2025"]);
  assert.equal(losesName(1), "1 registro perde o nome da empresa. Nenhum é apagado.");
  assert.equal(losesName(0), "Nenhum registro é dela.");
});

test("the address of the page says only what is not as it begins, and is read back", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  assert.equal(workHref({}), "/trabalho");
  assert.equal(workHref({ company: id, view: "feitas", many: 60 }), `/trabalho?empresa=${id}&visao=feitas&linhas=60`);
  const read = (address: string) => placeOf((name) => new URL(address, "http://x").searchParams.get(name) ?? "");
  assert.deepEqual(read(workHref({ company: "sem", view: "reunioes", person: id, q: "custos" })), { company: "sem", view: "reunioes", person: id, q: "custos", many: 30 });
  assert.deepEqual(read("/trabalho?empresa=x&visao=y&pessoa=z&linhas=9999"), { company: null, view: "abertas", person: null, q: "", many: 30 });
  assert.equal(noteHref("sem"), "/trabalho?novo=1");
});

test("what the assistant separated is checked before it is shown", () => {
  assert.deepEqual(draftsOf([{ kind: "request", summary: "  Revisar  os custos ", asker: "Marina", due: "2026-12-30" }, { kind: "decision", summary: "Sai às segundas", asker: null, due: "2026-12-30" }, { kind: "meeting", summary: "x" }, { kind: "note", summary: " " }, null]), [
    { kind: "request", summary: "Revisar os custos", asker: "Marina", due: "2026-12-30" },
    { kind: "decision", summary: "Sai às segundas", asker: "", due: "" },
  ]);
  assert.deepEqual(draftsOf("nada"), []);
  assert.equal(draftsOf(Array.from({ length: 40 }, () => ({ kind: "note", summary: "a" }))).length, 30);
});

test("what a record loses is said before it is saved", () => {
  const was = { company: true, asker: true, meeting: false, due: true, done: false };
  assert.equal(whatGoes(was, { area: "work", kind: "request", visibility: "private" }), null);
  assert.equal(whatGoes(was, { area: "work", kind: "request", visibility: "household" }), "Só você vê o que é de trabalho. Como “Nosso”, este registro perde a empresa, quem pediu e o dia.");
  assert.equal(whatGoes(was, { area: "home", kind: "request", visibility: "private" }), "Fora da área Trabalho, este registro perde a empresa, quem pediu e o dia.");
  assert.equal(whatGoes({ ...was, done: true }, { area: "work", kind: "note", visibility: "private" }), "Só um pedido ou um compromisso tem isso: este registro perde quem pediu, o dia e a marca de feita.");
  assert.equal(whatGoes({ company: false, asker: false, meeting: false, due: false, done: false }, { area: null, kind: "note", visibility: "household" }), null);
});
