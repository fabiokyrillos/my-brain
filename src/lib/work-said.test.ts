import assert from "node:assert/strict";
import { test } from "node:test";
import { type Company, type CompanySource, type WorkPerson, decide } from "./work.ts";
import { type Said, companyOf, corrects, dayTold, goesOn, inOurWords, isHeard, isMeetingHeld, isNewStatement, isPersonName, itemLine, newPeople, noneOpen, othersPromise, promisedLines, toDo } from "./work-said.ts";

const company = (id: string, name: string, aliases: string[] = []): Company => ({ id, name, aliases, ended_on: null });
const NAUTICA = company("n", "Náutica", ["NTC"]);
const ACO = company("a", "Aço Norte");
const BOTH = [NAUTICA, ACO];
const MARINA: WorkPerson = { id: "m", name: "Marina", relation: "gerente", company_id: "n" };
const TOMAS: WorkPerson = { id: "t", name: "Tomás", relation: "gerente", company_id: "a" };
const PEOPLE = [MARINA, TOMAS];

test("a person is only made of a name", () => {
  const names = ["Pedro", "Iara", "Rosa", "Miriam", "a Marina", "o Tomás", "João da Silva", "Marcos", "Vera", "Elaine", "Elias", "Mandela", "Quirino", "Dirceu", "Tiago", "rosa", "Maria Clara", "Falcão", "Decio", "Ana do financeiro"];
  const none = ["pediram", "pediu", "me pediram", "falaram", "disseram", "mandaram", "querem", "tenho que", "alguém", "eles", "ela", "o pessoal", "a equipe", "o time", "o cliente", "a diretoria", "o RH", "meu chefe", "Náutica", "a aço norte"];
  assert.deepEqual([names.length, none.length], [20, 20]);
  for (const said of names) assert.equal(isPersonName(said, BOTH), true, said);
  for (const said of [...none, "", "?", "a gente", "todo mundo", "quem pediu", "Rosa pediu", "minha gerente", "a coordenadora de TI", "NTC"]) assert.equal(isPersonName(said, BOTH), false, said);
  assert.equal(newPeople(["Rosa"]), "Pessoa nova: Rosa.");
  assert.equal(newPeople(["Rosa", "Iara"]), "Pessoas novas: Rosa e Iara.");
});

test("a message goes on from what was spoken of only with a word that points back", () => {
  for (const said of ["ele pediu o laudo", "ela também quer a planilha", "E também mandar a planilha", "e mais, revisar o contrato", "lá pediram o mapa", "nessa reunião ficou decidido parar a obra", "outra coisa: mandar o laudo", "e mandar a planilha", "Também pediram a ata", "pediram isso até sexta"]) assert.equal(goesOn(said), true, said);
  for (const said of ["pediram pra eu revisar os custos", "tenho que trocar o cabo do servidor", "a Marina pediu o laudo", "É preciso trocar o cabo", "e aí, tenho que trocar o cabo", "preciso revisá-la", "entregar o laudo essa semana", "reunião de custos ontem", "Prometi a planilha", "comprar o cabo e a tomada"]) assert.equal(goesOn(said), false, said);
});

test("a message that puts right what was just said", () => {
  for (const said of ["não é mesclar, é juntar", "não, é juntar", "na verdade era juntar", "é juntar, não mesclar", "errei, é na sexta", "era juntar", "corrige: juntar os relatórios"]) assert.equal(corrects(said), true, said);
  for (const said of ["não posso esquecer de trocar o cabo", "não é só isso, falta a planilha", "é preciso trocar o cabo", "pediram pra revisar os custos", "tenho que trocar o cabo"]) assert.equal(corrects(said), false, said);
});

test("what is told after a question may be something else", () => {
  const before = "pediram pra eu revisar os custos";
  assert.equal(isNewStatement("náutica", before, "Revisar os custos"), false);
  assert.equal(isNewStatement("os custos da náutica", before, "Revisar os custos"), false);
  assert.equal(isNewStatement("tenho que trocar o cabo do servidor", before, "Trocar o cabo do servidor"), true);
  assert.equal(isNewStatement("não é mesclar, é juntar", "ia mesclar os relatórios", "Juntar os relatórios"), false);
});

test("a company is heard in what was said, also as a voice writes it", () => {
  for (const said of ["na náutica", "a nautika pediu", "reunião da NTC"]) assert.equal(isHeard(NAUTICA, said), true, said);
  assert.equal(isHeard(ACO, "no aço"), true);
  assert.equal(isHeard(ACO, "lá na asso norte"), true);
  assert.equal(isHeard(company("k", "Kversa"), "reunião na que versa"), true);
  for (const said of ["pediram pra eu revisar os custos", "tenho que trocar o cabo do servidor", "a Marina pediu a tática"]) for (const c of BOTH) assert.equal(isHeard(c, said), false, `${c.name}: ${said}`);
});

test("the company of what was just spoken of counts only when the message goes on from it", () => {
  const said = (text: string, o: Partial<Said> = {}): Said => ({ text, before: "", answers: false, fixes: false, lately: "a marina pediu o laudo\nAnotado em **Náutica**. Marina pediu: o laudo", page: null, ...o });
  const of = (model: Company | null, from: CompanySource | null, s: Said) => {
    const { given, from: whence } = companyOf(BOTH, PEOPLE, { company: model, from }, s);
    const decided = decide(BOTH, given, whence, []);
    return "ask" in decided ? "ask" : (decided.company?.name ?? "none");
  };
  // Whatever the model says that it took it from.
  for (const from of ["talk", "said", "answer", null] as const) {
    assert.equal(of(NAUTICA, from, said("tenho que trocar o cabo do servidor")), "ask", `${from}`);
    assert.equal(of(NAUTICA, from, said("pediram pra eu revisar os custos")), "ask", `${from}`);
    assert.equal(of(NAUTICA, from, said("e também mandar a planilha")), "Náutica", `${from}`);
    assert.equal(of(ACO, from, said("pediram o laudo na aço norte")), "Aço Norte", `${from}`);
  }
  // Nor does it have to give it, when it goes on.
  assert.equal(of(null, null, said("e também mandar a planilha")), "Náutica");
  assert.equal(of(null, null, said("e também mandar a planilha", { lately: "oi\nOlá!" })), "ask");
  assert.equal(of(null, null, said("ela também quer o laudo", { lately: "Anotado em **Náutica**, e em **Aço Norte**" })), "ask");
  // The page counts, but for what is said.
  assert.equal(of(null, null, said("tenho que trocar o cabo", { page: ACO })), "Aço Norte");
  assert.equal(of(ACO, "talk", said("tenho que trocar o cabo", { page: ACO })), "Aço Norte");
  assert.equal(of(NAUTICA, "said", said("trocar o cabo na náutica", { page: ACO })), "Náutica");
  // An answer, and one that is no company.
  const after = { before: "pediram pra eu revisar os custos", answers: true };
  for (const text of ["náutica", "a 1", "1", "a primeira", "a da Marina"]) assert.equal(of(NAUTICA, "answer", said(text, after)), "Náutica", text);
  assert.equal(of(null, null, said("náutica", after)), "Náutica");
  for (const text of ["amanhã", "sei lá", "deixa pra lá", "tanto faz"]) assert.equal(of(NAUTICA, "answer", said(text, after)), "ask", text);
  assert.equal(of(null, "none", said("de nenhuma", after)), "none");
  assert.equal(of(null, "none", said("tenho que trocar o cabo")), "ask");
  // What is put right keeps its company, or gets the one that is said now.
  assert.equal(of(NAUTICA, "talk", said("não é mesclar, é juntar", { fixes: true, before: "ia mesclar os relatórios" })), "Náutica");
  assert.equal(of(ACO, "said", said("não, é da aço norte", { fixes: true, before: "a marina pediu o laudo na náutica" })), "Aço Norte");
});

test("the Wednesday that is said on a Thursday", () => {
  assert.equal(dayTold("2026-12-30", "reunião na quarta passada", "2026-12-31"), "2026-12-23");
  assert.equal(dayTold("2026-12-30", "na quarta-feira passada", "2026-12-31"), "2026-12-23");
  assert.equal(dayTold("2026-12-30", "reunião na quarta", "2026-12-31"), "2026-12-30");
  assert.equal(dayTold("2026-12-30", "reunião ontem", "2026-12-31"), "2026-12-30");
  assert.equal(dayTold("2026-12-23", "reunião na quarta passada", "2026-12-31"), "2026-12-23");
});

test("a meeting already held is told from one still to come", () => {
  const held = (said: string, kind: string, day: string) => isMeetingHeld(said, kind, day, "2026-12-31");
  assert.equal(held("reunião com a Marina na quarta passada", "appointment", "2026-12-30"), true);
  assert.equal(held("tive reunião com a Marina", "event", "2026-12-31"), true);
  assert.equal(held("reunião com a Marina hoje às 15h", "appointment", "2026-12-31"), false);
  assert.equal(held("reunião com a Marina amanhã", "event", "2027-01-01"), false);
  assert.equal(held("almocei com a Marina ontem", "event", "2026-12-30"), false);
});

test("a demand begins with what is to be done", () => {
  const kept: [string, string][] = [
    ["ia mesclar os relatórios", "Mesclar os relatórios"],
    ["Fiquei de mandar a planilha", "Mandar a planilha"],
    ["ela pediu pra eu ver os custos", "Ver os custos"],
    ["A Marina pediu para revisar os custos", "Revisar os custos"],
    ["me pediram pra repor o estoque", "Repor o estoque"],
    ["Tenho que trocar o cabo do servidor", "Trocar o cabo do servidor"],
    ["e eu fiquei de ligar para o José", "Ligar para o José"],
    ["prometi que ia mandar a ata", "Mandar a ata"],
    ["Mandar o relatório.", "Mandar o relatório"],
    ["revisar o que ela pediu para ver", "Revisar o que ela pediu para ver"],
    // What comes to no verb stays as it was said.
    ["pediram o laudo", "Pediram o laudo"],
    ["Laudo da caldeira", "Laudo da caldeira"],
    ["ia", "Ia"],
  ];
  for (const [said, is] of kept) assert.equal(toDo(said), is, said);
});

test("somebody else's promise is a note that says whose it is; in doubt, it is of who speaks", () => {
  assert.equal(othersPromise("Mandar os números", "reunião com o tomás, ele ia mandar os números", ["Tomás"]), "Tomás ia mandar os números");
  assert.equal(othersPromise("Ele ia mandar os números", "", []), "Ele ia mandar os números");
  assert.equal(othersPromise("Mandar a ata", "Ela ficou de mandar a ata", ["Marina", "Rui"]), "Ela ficou de mandar a ata");
  assert.equal(othersPromise("Mandar os números", "o tomás ficou de mandar os números", [], ["Marina", "Tomás"]), "Tomás ficou de mandar os números");
  assert.equal(othersPromise("Mandar os números", "reunião com o tomás ia mandar os números", ["Tomás"]), null);
  assert.equal(othersPromise("Mesclar os relatórios", "reunião com a marina ontem, ia mesclar os relatórios", ["Marina"]), null);
  assert.equal(othersPromise("Mandar a ata", "ela pediu a ata e eu fiquei de mandar a ata", ["Marina"]), null);
  // Somebody that nobody knows yet, by the name that the model gave.
  assert.equal(inOurWords([{ kind: "commitment", summary: "Mandar os números", asker: "Caio", due: "" }], "o Caio ficou de mandar os números", ["Marina"], { companies: BOTH, people: PEOPLE, company: "n" })[0].summary, "Caio ficou de mandar os números");
  assert.deepEqual(
    inOurWords([{ kind: "commitment", summary: "Mandar os números", asker: "Tomás", due: "2027-01-02" }, { kind: "request", summary: "pediram pra ver os custos", asker: "pediram", due: "" }, { kind: "request", summary: "Ver o mapa", asker: "minha gerente", due: "" }, { kind: "request", summary: "Ver a ata", asker: "Rosa", due: "" }, { kind: "decision", summary: "A obra para", asker: "", due: "" }], "ele ia mandar os números", ["Tomás"], { companies: BOTH, people: PEOPLE, company: "n" }).map((d) => [d.kind, d.summary, d.asker]),
    [["note", "Tomás ia mandar os números", ""], ["request", "Ver os custos", ""], ["request", "Ver o mapa", "minha gerente"], ["request", "Ver a ata", "Rosa"], ["decision", "A obra para", ""]],
  );
});

test("each thing as it is told", () => {
  const line = (kind: string, summary: string, asker: string | null = null) => itemLine({ kind, summary, asker });
  assert.equal(line("request", "Revisar os custos", "Marina"), "Marina pediu: revisar os custos");
  assert.equal(line("request", "Revisar os custos"), "Pediram: revisar os custos");
  assert.equal(line("commitment", "Mandar a ata", "Marina"), "Você prometeu: mandar a ata");
  assert.equal(line("decision", "A entrega passa a ser na segunda"), "Decidido: a entrega passa a ser na segunda");
  assert.equal(line("note", "Tomás ia mandar os números"), "Anotado: Tomás ia mandar os números");
});

test("nothing asked by somebody, and what was promised where they were", () => {
  assert.equal(noneOpen("Marina", "o que a marina me pediu?"), "Nenhum pedido aberto da Marina.");
  assert.equal(noneOpen("Tomás", "algum pedido do Tomás?"), "Nenhum pedido aberto do Tomás.");
  assert.equal(noneOpen("Marina", "o que meu gerente me pediu?"), "Nenhum pedido aberto de Marina.");
  const item = (meeting: string | null, summary: string, due_on: string | null = null) => ({ summary, raw_text: summary, meeting_id: meeting, meeting_at: meeting && "2026-12-30T15:00:00Z", due_on });
  assert.deepEqual(promisedLines([item("x", "Mesclar os relatórios"), item("x", "Mandar a ata", "2027-01-02"), item(null, "Ligar para o Rui")], (d) => `dia ${d}`, "2026-12-31", "America/Recife"), [
    "Na reunião de 30 de dezembro, você prometeu: mesclar os relatórios; mandar a ata, até dia 2027-01-02.",
    "Você prometeu: ligar para o Rui.",
  ]);
});
