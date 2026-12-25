import { localParts, shortDay } from "./time.ts";
import { counted } from "./text.ts";

/**
 * The words of the week that each member gets on WhatsApp on Sunday evening, made from the answer of `weekly_summary`
 * (migration 20261225045105) and nothing else. Every number is the database's: here nothing is counted, added or left
 * out, and no money is ever told. No secret; tested in week.test.ts.
 */

type Named = { title: string };
type OnDay = Named & { on_day: string };

export type Week = {
  /** The Monday and the Sunday. */
  from: string;
  to: string;
  reminders: (Named & { due_at: string; household: boolean })[];
  reminders_more: number;
  reminders_late: number;
  /** `at`: null when it was told without a time. */
  appointments: (OnDay & { at: string | null; household: boolean })[];
  dates: OnDay[];
  /** `days_until`: from today to its first day; negative once it has begun. */
  trips: (Named & { ends_on: string; days_until: number })[];
  expiries: (Named & { expires_on: string })[];
  chores: {
    week: OnDay[];
    week_more: number;
    late: number;
    late_list: (Named & { days_late: number })[];
    done: number;
    caught_up: (Named & { days_late: number })[];
  };
  pending: number;
  shopping: number;
};

const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });

/** "seg 28". */
const dayWords = (date: string) => `${weekday.format(new Date(`${date}T12:00:00Z`)).replace(".", "")} ${Number(date.slice(8))}`;

/** "9h", "18h30". */
function hourWords(time: string) {
  const [hour, minute] = time.split(":");
  return `${Number(hour)}h${minute === "00" ? "" : minute}`;
}

/** "5 a 11 jan", or "28 dez a 3 jan" across two months. */
const spanWords = (from: string, to: string) => `${from.slice(0, 7) === to.slice(0, 7) ? Number(from.slice(8)) : shortDay(from)} a ${shortDay(to)}`;

/** WhatsApp has no way to escape its marks: one that could open or close a bold or an italic gives way to its twin, which means nothing there. */
const TWINS: Record<string, string> = { "*": "∗", _: "ˍ" };

/** A title as it was written, in one line. A mark between two letters does nothing, and stays. */
const titleWords = (title: string) =>
  title
    .replace(/\s*[\r\n\u0085\u2028\u2029]+\s*/g, " ")
    .trim()
    .replace(/(?<![\p{L}\p{N}])[*_]|[*_](?![\p{L}\p{N}])/gu, (mark) => TWINS[mark]);

const row = (day: string, { title }: Named, ours = false) => `• ${day} · ${titleWords(title)}${ours ? " (da casa)" : ""}`;
const more = (n: number) => (n > 0 ? [`e mais ${n}`] : []);
const daysWords = (n: number) => counted(n, "dia", "dias");

/** The reminders and the appointments in one list, by their moment; one with no time stands at the noon that the database keeps for it. */
function agenda(w: Week, timeZone: string) {
  const at = (iso: string) => {
    const { date, time } = localParts(iso, timeZone);
    return { moment: `${date} ${time}`, day: `${dayWords(date)}, ${hourWords(time)}` };
  };
  return [
    ...w.reminders.map((r) => ({ ...at(r.due_at), of: r })),
    ...w.appointments.map((a) => ({ ...(a.at ? at(a.at) : { moment: `${a.on_day} 12:00`, day: dayWords(a.on_day) }), of: a })),
  ]
    .sort((a, b) => (a.moment < b.moment ? -1 : a.moment > b.moment ? 1 : 0))
    .map(({ day, of }) => row(day, of, of.household));
}

function choreLines({ week, week_more, late, late_list, done, caught_up }: Week["chores"]) {
  // The database counts as late what is due today, on the day before the week: it has no days yet.
  const oldest = late_list.map((c) => `${titleWords(c.title)} (${c.days_late === 0 ? "vence hoje" : daysWords(c.days_late)})`).join(", ");
  const toDo = [
    ...week.map((c) => row(dayWords(c.on_day), c)),
    ...more(week_more),
    ...(late === 0 ? [] : [late === 1 ? `1 atrasada: ${oldest}` : `${late} atrasadas. As mais antigas: ${oldest}`]),
  ];
  const wasDone = [
    ...(done === 0 ? [] : [counted(done, "tarefa feita na última semana", "tarefas feitas na última semana")]),
    ...caught_up.map((c) => `🎉 Parabéns: “${titleWords(c.title)}” saiu do atraso depois de ${daysWords(c.days_late)}.`),
  ];
  return [...toDo, ...(toDo.length > 0 && wasDone.length > 0 ? [""] : []), ...wasDone];
}

function tripWords({ title, days_until: n, ends_on }: Week["trips"][number]) {
  const when = n < 0 ? `em andamento, até ${dayWords(ends_on)}` : n === 0 ? "começa hoje" : n === 1 ? "começa amanhã" : `faltam ${n} dias`;
  return `• ${titleWords(title)}: ${when}`;
}

/** One member's message, in the time zone of that member. */
export function weekMessage(w: Week, timeZone: string) {
  const sections: [string, string[]][] = [
    [
      "Compromissos e lembretes",
      [...agenda(w, timeZone), ...more(w.reminders_more), ...(w.reminders_late === 0 ? [] : [counted(w.reminders_late, "lembrete atrasado", "lembretes atrasados")])],
    ],
    [w.chores.week.length > 0 ? "Casa nesta semana" : "Casa", choreLines(w.chores)],
    ["Datas", w.dates.map((d) => row(dayWords(d.on_day), d))],
    ["Viagem", w.trips.map(tripWords)],
    ["Vencimentos", w.expiries.map((e) => row(dayWords(e.expires_on), e))],
    [
      "Esperando você",
      [
        ...(w.pending === 0 ? [] : [`• ${counted(w.pending, "pendência", "pendências")} no app`]),
        ...(w.shopping === 0 ? [] : [`• ${counted(w.shopping, "item", "itens")} na lista de compras`]),
      ],
    ],
  ];
  const told = sections.filter(([, lines]) => lines.length > 0).map(([name, lines]) => [`*${name}*`, ...lines].join("\n"));
  return [`*Sua semana* · ${spanWords(w.from, w.to)}`, ...(told.length > 0 ? told : ["Nada marcado para esta semana."])].join("\n\n");
}
