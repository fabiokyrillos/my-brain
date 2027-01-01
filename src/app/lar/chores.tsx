import Link from "next/link";
import { Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Columns } from "@/components/columns";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { LOOKS, Meter } from "@/components/meter";
import { NoticeForm } from "@/components/notice-form";
import { Part, early } from "@/components/part";
import { Initial, People } from "@/components/people";
import { QuietLines, QuietSheet, StillLine } from "@/components/quiet-line";
import { PartShapes, QuietShape } from "@/components/shapes";
import { Opener } from "@/components/sheet";
import { SubmitButton } from "@/components/submit-button";
import { Ticked } from "@/components/tick";
import { Unread } from "@/components/unread";
import { type Completion, type DoneBy, allChores, choreDays, doneDays, lastDone, stillWords } from "@/lib/chores";
import { type ChoreShare, type HouseMember, type Share, barParts, doneText, houseToday, readChores, readDivision, readDivisionByChore, readMembers, readOwners, readTurns, rows } from "@/lib/house";
import { activeChores } from "@/lib/pending";
import type { Session } from "@/lib/session";
import { DEFAULT_TIMEZONE, addDays, startOfDay } from "@/lib/time";
import { undoDone } from "./actions";
import { ChoreDays, EveryChore, type House } from "./chore-lists";
import { NewChore } from "./new-chore";

/** How far back "Feitas" goes, today included, with how many rows. */
const BACK = 14;
const RECENT = 20;

const PERIODS = { month: { days: 30, label: "30 dias" }, year: { days: 365, label: "12 meses" } };
type Period = keyof typeof PERIODS;

/** `all`: the inactive ones too (`inativas=1`); `year`: the division of twelve months (`periodo=12-meses`). */
export async function ChoresView({ session, all, year }: { session: Session; all: boolean; year: boolean }) {
  const { supabase: db, userId } = session;
  const today = houseToday();
  const period: Period = year ? "year" : "month";
  const { days } = PERIODS[period];
  const done = () => db.from("chore_completions").select("id, chore_id, done_on, created_at, chores(title), members(id, display_name)");

  const divided = early(Promise.all([readDivision(db, days), readDivisionByChore(db, days)]));
  const made = early(Promise.all([
    rows<Completion>(
      done().gt("done_on", addDays(today, -BACK)).order("done_on", { ascending: false }).order("created_at", { ascending: false }).limit(RECENT),
      "recent completions",
    ),
    // Recorded today, on either channel: each chore's latest record can still be undone here, whatever its day.
    rows<Completion>(
      done().neq("source", "casa").gte("created_at", startOfDay(today, DEFAULT_TIMEZONE).toISOString()).order("created_at", { ascending: false }).limit(50),
      "completions of today",
    ),
  ]));
  const [everything, members, owners, turns] = await Promise.all([all ? readChores(db, true) : activeChores(db), readMembers(db), readOwners(db), readTurns(db)]);
  // Of a house with no chore, not even an inactive one, every other block would only say that it has nothing.
  if (everything.length === 0 && (all || (await readChores(db, true)).length === 0)) {
    return (
      <Empty whole title="Nenhuma tarefa ainda." opens={{ label: "Nova tarefa", form: <NewChore members={members} /> }}>
        O que se repete na casa fica aqui, com o dia de fazer e de quem é a vez.
      </Empty>
    );
  }

  const { days: week, still } = choreDays(everything, turns, userId, today);
  const active = everything.filter((c) => c.is_active).length;
  const house: House = { members, owners, turns, userId, today };

  const address = (to: { all?: boolean; year?: boolean }) => {
    const query = new URLSearchParams([...((to.all ?? all) ? [["inativas", "1"]] : []), ...((to.year ?? year) ? [["periodo", "12-meses"]] : [])]).toString();
    return query ? `/lar?${query}` : "/lar";
  };

  const waiting = <PartShapes><QuietShape rows={1} /></PartShapes>;
  return (
    <People names={members.map((m) => m.display_name)}>
      <Opener phone dock="main" label="Nova tarefa">
        <NewChore members={members} />
      </Opener>
      <Columns
        wide="left"
        left={<ChoreDays days={week} house={house} />}
        right={
          <QuietLines>
            <Part what="Não consegui ler a divisão da casa." failed={<Unread quiet>Não consegui ler a divisão da casa.</Unread>} waiting={waiting} read={divided}>
              {([shares, byChore]) => (byChore.length > 0 ? <Division period={period} open={year && !all} other={address({ year: !year })} shares={shares} byChore={byChore} members={members} userId={userId} /> : null)}
            </Part>
            <Part what="Não consegui ler o que foi feito." failed={<Unread quiet>Não consegui ler o que foi feito.</Unread>} waiting={waiting} read={made}>
              {([recent, recorded]) => <DoneDays days={doneDays(recent, recorded, today)} />}
            </Part>
            {still > 0 ? <StillLine words={stillWords(still)} /> : null}
            <QuietSheet title="Todas as tarefas" open={all} words={active === 1 ? "A única tarefa" : `Todas as ${active} tarefas`}>
              <EveryChore chores={allChores(everything)} all={all} other={address({ all: !all })} house={house} />
            </QuietSheet>
          </QuietLines>
        }
      />
    </People>
  );
}

/** Each in the colour of their letter; what has no author is as the track. */
const LOOK = ["first", "second"] as const;

/** Who did how many, by the order of the members and never by who did more: a bar between the two, and the whole of it in a sheet. `other`: the address with the other period; `open`: it was asked for. */
function Division({ period, open, other, shares, byChore, members, userId }: { period: Period; open: boolean; other: string; shares: Share[]; byChore: ChoreShare[]; members: HouseMember[]; userId: string }) {
  const place = (s: Pick<Share, "member_id">) => (s.member_id === null ? members.length : members.findIndex((m) => m.id === s.member_id));
  const all = shares.toSorted((a, b) => place(a) - place(b));
  const parts = barParts(all.map((s) => s.done));
  const look = (s: Share) => LOOK[place(s)] ?? "none";
  const chores = Map.groupBy(byChore, (s) => s.chore_id);
  const nameOf = (s: Pick<Share, "member_id" | "display_name">, none = "Sem autor") => (s.member_id === userId ? "Você" : (s.display_name ?? none));
  const then = PERIODS[period === "year" ? "month" : "year"].label;
  const said = all.map((s) => `${nameOf(s)}: ${doneText(s.done)}`).join("; ");
  const bar = (label?: string) => (
    <Meter
      label={label}
      pieces={all.flatMap((s, i) => {
        const part = parts[i];
        return part ? { size: part.share / 100, least: part.least, look: look(s) } : [];
      })}
    />
  );
  const [first, second] = members.map((m) => ({ name: m.display_name, done: all.find((s) => s.member_id === m.id)?.done ?? 0 }));
  return (
    <QuietSheet
      title="Divisão da casa"
      open={open}
      label={`Divisão da casa, ${PERIODS[period].label}. ${said}`}
      words={
        <span className="flex items-center gap-2 font-semibold text-ink">
          {first ? <Initial name={first.name} said={null} /> : null}
          {first?.done}
          <span className="min-w-0 flex-1">{bar()}</span>
          {second?.done}
          {second ? <Initial name={second.name} said={null} /> : null}
          {period === "year" ? <span className="font-normal text-muted">{PERIODS.year.label}</span> : null}
        </span>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <p className="text-label font-normal text-muted">Conta tarefas, não esforço.</p>
        <Link href={other} scroll={false} replace aria-label={`${PERIODS[period].label}. Ver ${then}`} title={`Ver ${then}`} className={`relative ${button.tonal}`}>
          {PERIODS[period].label}
          <Icon name="down" size={16} />
          <LinkPending />
        </Link>
      </div>
      {bar(said)}
      <ul className="flex flex-wrap justify-between gap-x-4">
        {all.map((s) => (
          <li key={s.member_id ?? ""} className="flex min-h-8 max-w-full items-center gap-2">
            <span aria-hidden className={`size-3 shrink-0 rounded-full ${LOOKS[look(s)]}`} />
            <span className="min-w-0 wrap-anywhere">
              {nameOf(s)} <b className="font-semibold">{doneText(s.done)}</b>
            </span>
          </li>
        ))}
      </ul>
      <Rows label="Por tarefa">
        {[...chores].map(([id, of]) => (
          <Row key={id} title={of[0].title} meta={of.toSorted((a, b) => place(a) - place(b)).map((s) => `${nameOf(s, "sem autor")} ${s.done}`).join(" · ")} />
        ))}
      </Rows>
    </QuietSheet>
  );
}

/** "Feitas": the last day that has something, and in its sheet every one of them, each thing with who did it and "Desfazer" where it still can be. */
function DoneDays({ days }: { days: DoneBy[][] }) {
  const words = lastDone(days);
  if (!words) return null;
  return (
    <QuietSheet title="Feitas" words={words}>
      {days.map((day) => (
        <section key={day[0].day} className="flex flex-col">
          <h3 className="text-label text-muted">{day[0].label}</h3>
          <Rows>
            {day.flatMap((by) =>
              by.things.map((t) => (
                <Row
                  key={t.id}
                  quiet
                  lead={<Ticked />}
                  title={t.title}
                  trail={
                    <span className="flex items-center gap-2">
                      {t.undoable ? (
                        <NoticeForm action={undoDone} submit={<SubmitButton kind="tonal">Desfazer</SubmitButton>}>
                          <input type="hidden" name="id" value={t.id} />
                        </NoticeForm>
                      ) : null}
                      <Initial name={by.name} />
                    </span>
                  }
                />
              )),
            )}
          </Rows>
        </section>
      ))}
    </QuietSheet>
  );
}
