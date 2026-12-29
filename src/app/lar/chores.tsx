import Link from "next/link";
import { Block, Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Columns } from "@/components/columns";
import { DayFold, Fold } from "@/components/fold";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { LOOKS, Meter } from "@/components/meter";
import { NoticeForm } from "@/components/notice-form";
import { Part, early } from "@/components/part";
import { PartShapes, RowsShape } from "@/components/shapes";
import { SubmitButton } from "@/components/submit-button";
import { Ticked } from "@/components/tick";
import { type Completion, type DoneBy, doneDays, dueChores } from "@/lib/chores";
import { type ChoreShare, type Share, barParts, doneText, houseToday, readChores, readDivision, readDivisionByChore, readMembers, readOwners, readTurns, rows } from "@/lib/house";
import { activeChores } from "@/lib/pending";
import type { Session } from "@/lib/session";
import { DEFAULT_TIMEZONE, addDays, isStale, startOfDay } from "@/lib/time";
import { undoDone } from "./actions";
import { ChoresAhead, DueChores, type House } from "./chore-lists";
import { NewChore } from "./new-chore";

/** How far "Próximos dias" looks, and how far back "Feitas" goes, today included, with how many rows; and how many of its days are in sight. */
const AHEAD = 7;
const BACK = 14;
const RECENT = 20;
const DAYS = 3;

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

  const active = everything.filter((c) => c.is_active);
  const ahead = active.filter((c) => c.days_until > 0 && !isStale(c.days_until));
  const house: House = { members, owners, turns, userId, today };

  const address = (to: { all?: boolean; year?: boolean }) => {
    const query = new URLSearchParams([...((to.all ?? all) ? [["inativas", "1"]] : []), ...((to.year ?? year) ? [["periodo", "12-meses"]] : [])]).toString();
    return query ? `/lar?${query}` : "/lar";
  };

  return (
    <Columns
      left={<DueChores {...dueChores(active, turns, userId)} house={house} />}
      right={
        <>
          <ChoresAhead
            days={AHEAD}
            soon={ahead.filter((c) => c.days_until <= AHEAD)}
            later={ahead.filter((c) => c.days_until > AHEAD)}
            inactive={everything.filter((c) => !c.is_active)}
            active={active.length}
            all={all}
            other={address({ all: !all })}
            house={house}
          />
          <Part what="Não consegui ler o que foi feito." safe="As tarefas estão guardadas." waiting={<PartShapes><RowsShape rows={3} /></PartShapes>} read={made}>
            {([recent, recorded]) => <DoneDays days={doneDays(recent, recorded, today)} />}
          </Part>
          <Part what="Não consegui ler a divisão da casa." safe="As tarefas estão guardadas." waiting={<PartShapes><RowsShape on="card" rows={2} control /></PartShapes>} read={divided}>
            {([shares, byChore]) => <Division period={period} other={address({ year: !year })} shares={shares} byChore={byChore} userId={userId} />}
          </Part>
        </>
      }
    />
  );
}

/** The first member in ink and the other in grey, by their order and never by who did more; without an author, as the track. */
const partLook = (s: Share, i: number) => (s.member_id === null ? "none" : i === 0 ? "done" : "other");

/** `other`: the address with the other period. */
function Division({ period, other, shares, byChore, userId }: { period: Period; other: string; shares: Share[]; byChore: ChoreShare[]; userId: string }) {
  const parts = barParts(shares.map((s) => s.done));
  const chores = Map.groupBy(byChore, (s) => s.chore_id);
  const nameOf = (s: Pick<Share, "member_id" | "display_name">, none = "Sem autor") => (s.member_id === userId ? "Você" : (s.display_name ?? none));
  const then = PERIODS[period === "year" ? "month" : "year"].label;
  return (
    <Block
      on={byChore.length > 0 ? "card" : "ground"}
      title="Divisão da casa"
      action={
        <Link href={other} scroll={false} aria-label={`${PERIODS[period].label}. Ver ${then}`} title={`Ver ${then}`} className={`relative ${button.tonal}`}>
          {PERIODS[period].label}
          <Icon name="down" size={16} />
          <LinkPending />
        </Link>
      }
    >
      {byChore.length === 0 ? (
        <Empty>Nenhuma tarefa registrada nos últimos {PERIODS[period].label}.</Empty>
      ) : (
        <>
          <Meter
            label={shares.map((s) => `${nameOf(s)}: ${doneText(s.done)}`).join("; ")}
            pieces={shares.flatMap((s, i) => {
              const part = parts[i];
              return part ? { size: part.share / 100, least: part.least, look: partLook(s, i) } : [];
            })}
          />
          <ul className="flex flex-wrap justify-between gap-x-4">
            {shares.map((s, i) => (
              <li key={s.member_id ?? ""} className="flex min-h-8 max-w-full items-center gap-2">
                <span aria-hidden className={`size-3 shrink-0 rounded-full ${LOOKS[partLook(s, i)]}`} />
                <span className="min-w-0 wrap-anywhere">
                  {nameOf(s)} <b className="font-semibold">{doneText(s.done)}</b>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <p className="text-meta text-muted">Conta tarefas, não esforço.</p>
            <Fold label="Por tarefa" less="Esconder a divisão por tarefa" list>
              <Rows>
                {[...chores].map(([id, of]) => (
                  <Row key={id} title={of[0].title} meta={of.map((s) => `${nameOf(s, "sem autor")} ${s.done}`).join(" · ")} />
                ))}
              </Rows>
            </Fold>
          </div>
        </>
      )}
    </Block>
  );
}

/** "Feitas": one line for each day and person, which opens in place what was done, with "Desfazer" where it still can be. */
function DoneDays({ days }: { days: DoneBy[][] }) {
  const line = (d: DoneBy) => (
    <li key={d.key}>
      <DayFold day={d.label} name={d.name} words={d.things.map((t) => t.title).join(", ")}>
        <Rows label={`${d.label}, ${d.name ?? "sem autor"}`}>
          {d.things.map((t) => (
            <Row
              key={t.id}
              quiet
              lead={<Ticked />}
              title={t.title}
              trail={
                t.undoable ? (
                  <NoticeForm action={undoDone} submit={<SubmitButton kind="tonal">Desfazer</SubmitButton>}>
                    <input type="hidden" name="id" value={t.id} />
                  </NoticeForm>
                ) : null
              }
            />
          ))}
        </Rows>
      </DayFold>
    </li>
  );
  return (
    <Block title="Feitas">
      {days.length === 0 ? <Empty>Nada nos últimos {BACK} dias.</Empty> : null}
      <ul className="divide-y divide-line">{days.slice(0, DAYS).flat().map(line)}</ul>
      {days.length > DAYS ? (
        <Fold label="Ver mais dias" rest list>
          <ul className="divide-y divide-line">{days.slice(DAYS).flat().map(line)}</ul>
        </Fold>
      ) : null}
    </Block>
  );
}
