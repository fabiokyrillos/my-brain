// The words of the week told on WhatsApp, on invented names. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { type Week, weekMessage } from "./week.ts";

const RECIFE = "America/Recife";
const NONE: Week = {
  from: "2031-06-02",
  to: "2031-06-08",
  reminders: [],
  reminders_more: 0,
  reminders_late: 0,
  appointments: [],
  dates: [],
  trips: [],
  expiries: [],
  chores: { week: [], week_more: 0, late: 0, late_list: [], done: 0, caught_up: [] },
  pending: 0,
  shopping: 0,
};
const chores = (c: Partial<Week["chores"]>) => ({ chores: { ...NONE.chores, ...c } });
/** The message without its head. */
const body = (w: Partial<Week>, tz = RECIFE) => weekMessage({ ...NONE, ...w }, tz).split("\n\n").slice(1).join("\n\n");
const head = (from: string, to: string) => weekMessage({ ...NONE, from, to }, RECIFE).split("\n")[0];

test("the head: inside a month, across two, and across two years", () => {
  assert.equal(head("2031-06-02", "2031-06-08"), "*Sua semana* · 2 a 8 jun");
  assert.equal(head("2031-04-28", "2031-05-04"), "*Sua semana* · 28 abr a 4 mai");
  assert.equal(head("2030-12-30", "2031-01-05"), "*Sua semana* · 30 dez a 5 jan");
});

test("a week with nothing", () => {
  assert.equal(weekMessage(NONE, RECIFE), "*Sua semana* · 2 a 8 jun\n\nNada marcado para esta semana.");
});

test("everything together, in its order", () => {
  const week: Week = {
    ...NONE,
    reminders: [
      { title: "Um", due_at: "2031-06-02T12:00:00+00:00", household: false },
      { title: "Dois", due_at: "2031-06-06T21:30:00+00:00", household: true },
    ],
    reminders_more: 3,
    reminders_late: 2,
    appointments: [{ title: "Três", on_day: "2031-06-04", at: null, household: false }],
    dates: [{ title: "Quatro", on_day: "2031-06-05" }],
    trips: [{ title: "Cinco", ends_on: "2031-06-30", days_until: 12 }],
    expiries: [{ title: "Seis", expires_on: "2031-06-08" }],
    chores: {
      week: [{ title: "Sete", on_day: "2031-06-03" }, { title: "Oito", on_day: "2031-06-05" }],
      week_more: 2,
      late: 7,
      late_list: [{ title: "Nove", days_late: 9 }, { title: "Dez", days_late: 4 }],
      done: 5,
      caught_up: [{ title: "Onze", days_late: 23 }],
    },
    pending: 1,
    shopping: 5,
  };
  assert.equal(
    weekMessage(week, RECIFE),
    `*Sua semana* · 2 a 8 jun

*Compromissos e lembretes*
• seg 2, 9h · Um
• qua 4 · Três
• sex 6, 18h30 · Dois (da casa)
e mais 3
2 lembretes atrasados

*Casa nesta semana*
• ter 3 · Sete
• qui 5 · Oito
e mais 2
7 atrasadas. As mais antigas: Nove (9 dias), Dez (4 dias)

5 tarefas feitas na última semana
🎉 Parabéns: “Onze” saiu do atraso depois de 23 dias.

*Datas*
• qui 5 · Quatro

*Viagem*
• Cinco: faltam 12 dias

*Vencimentos*
• dom 8 · Seis

*Esperando você*
• 1 pendência no app
• 5 itens na lista de compras`,
  );
});

test("the seven days of the week", () => {
  const dates = [2, 3, 4, 5, 6, 7, 8].map((d) => ({ title: "x", on_day: `2031-06-0${d}` }));
  assert.deepEqual([...body({ dates }).matchAll(/• (\S+ \d+)/g)].map((m) => m[1]), ["seg 2", "ter 3", "qua 4", "qui 5", "sex 6", "sáb 7", "dom 8"]);
});

test("a time and its day are those of the member's time zone", () => {
  const reminders = [{ title: "x", due_at: "2031-06-02T03:10:00+00:00", household: false }];
  assert.equal(body({ reminders }), "*Compromissos e lembretes*\n• seg 2, 0h10 · x");
  assert.equal(body({ reminders }, "Asia/Tokyo"), "*Compromissos e lembretes*\n• seg 2, 12h10 · x");
  assert.equal(body({ reminders }, "America/Los_Angeles"), "*Compromissos e lembretes*\n• dom 1, 20h10 · x");
  assert.match(body({ reminders: [{ ...reminders[0], due_at: "2031-06-02T12:05:00+00:00" }] }), /seg 2, 9h05 ·/);
});

test("reminders and appointments are one list by their moment; one with no time stands at noon", () => {
  const at = (hour: number) => `2031-06-03T${String(hour + 3).padStart(2, "0")}:00:00+00:00`;
  const reminders = [{ title: "b", due_at: at(10), household: false }, { title: "e", due_at: at(15), household: false }];
  const appointments = [
    { title: "a", on_day: "2031-06-03", at: at(8), household: false },
    { title: "c", on_day: "2031-06-03", at: null, household: true },
    { title: "d", on_day: "2031-06-03", at: at(14), household: false },
  ];
  assert.equal(body({ reminders, appointments }), "*Compromissos e lembretes*\n• ter 3, 8h · a\n• ter 3, 10h · b\n• ter 3 · c (da casa)\n• ter 3, 14h · d\n• ter 3, 15h · e");
});

test("each count with none, one and two", () => {
  assert.deepEqual([0, 1, 2].map((n) => body({ reminders_late: n })), ["Nada marcado para esta semana.", "*Compromissos e lembretes*\n1 lembrete atrasado", "*Compromissos e lembretes*\n2 lembretes atrasados"]);
  assert.deepEqual([0, 1, 2].map((n) => body({ pending: n, shopping: 1 })), ["*Esperando você*\n• 1 item na lista de compras", "*Esperando você*\n• 1 pendência no app\n• 1 item na lista de compras", "*Esperando você*\n• 2 pendências no app\n• 1 item na lista de compras"]);
  assert.equal(body({ shopping: 2 }), "*Esperando você*\n• 2 itens na lista de compras");
  assert.deepEqual([1, 2].map((n) => body(chores({ done: n }))), ["*Casa*\n1 tarefa feita na última semana", "*Casa*\n2 tarefas feitas na última semana"]);
});

test("the late chores: one, several, a day, and one that is due today", () => {
  const late = (...days: number[]) => body(chores({ late: days.length, late_list: days.map((days_late, i) => ({ title: `T${i}`, days_late })) }));
  assert.equal(late(9), "*Casa*\n1 atrasada: T0 (9 dias)");
  assert.equal(late(2, 1), "*Casa*\n2 atrasadas. As mais antigas: T0 (2 dias), T1 (1 dia)");
  assert.equal(late(2, 0), "*Casa*\n2 atrasadas. As mais antigas: T0 (2 dias), T1 (vence hoje)");
});

test("the house: its title says the week only when something is due in it, and what was done stands apart", () => {
  const week = [{ title: "x", on_day: "2031-06-02" }];
  assert.equal(body(chores({ week })), "*Casa nesta semana*\n• seg 2 · x");
  assert.equal(body(chores({ week, done: 1 })), "*Casa nesta semana*\n• seg 2 · x\n\n1 tarefa feita na última semana");
  assert.equal(body(chores({ done: 2, caught_up: [{ title: "y", days_late: 40 }, { title: "z", days_late: 16 }] })), "*Casa*\n2 tarefas feitas na última semana\n🎉 Parabéns: “y” saiu do atraso depois de 40 dias.\n🎉 Parabéns: “z” saiu do atraso depois de 16 dias.");
});

test("a trip: days ahead, tomorrow, today, and under way", () => {
  const trip = (days_until: number) => body({ trips: [{ title: "x", ends_on: "2031-06-06", days_until }] });
  assert.deepEqual([2, 1, 0, -1].map(trip), ["faltam 2 dias", "começa amanhã", "começa hoje", "em andamento, até sex 6"].map((w) => `*Viagem*\n• x: ${w}`));
});

test("each of the other sections alone", () => {
  assert.equal(body({ dates: [{ title: "x", on_day: "2031-06-02" }] }), "*Datas*\n• seg 2 · x");
  assert.equal(body({ expiries: [{ title: "x", expires_on: "2031-06-02" }] }), "*Vencimentos*\n• seg 2 · x");
});

test("a title is one line, whole, and its marks make no bold and no italic", () => {
  const told = (title: string) => body({ dates: [{ title, on_day: "2031-06-02" }] }).slice("*Datas*\n• seg 2 · ".length);
  assert.equal(told("um\ndois \r\n três\u2028quatro\n"), "um dois três quatro");
  assert.equal(told("*um* e _dois_"), "∗um∗ e ˍdoisˍ");
  assert.equal(told("5* e a_b_c e 2*3"), "5∗ e a_b_c e 2*3");
  assert.equal(told("🙂 *🙂*"), "🙂 ∗🙂∗");
  const long = "ã".repeat(200);
  assert.equal(told(long), long);
  const all = weekMessage({ ...NONE, trips: [{ title: "*t*", ends_on: "2031-06-06", days_until: 3 }], ...chores({ late: 1, late_list: [{ title: "_l_", days_late: 3 }], done: 1, caught_up: [{ title: "*c*", days_late: 20 }] }) }, RECIFE);
  assert.deepEqual(all.split("\n").filter((l) => /[*_]/.test(l)), ["*Sua semana* · 2 a 8 jun", "*Casa*", "*Viagem*"]);
});
