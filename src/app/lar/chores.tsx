import Link from "next/link";
import { Block, DayMonth, Empty, Late, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Columns } from "@/components/columns";
import { Fold } from "@/components/disclosure";
import { EditDialog } from "@/components/edit-dialog";
import { CheckField, Field, Select, inputClass, pairClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Segments } from "@/components/tabs";
import { Tick, Ticked } from "@/components/tick";
import type { Session } from "@/lib/session";
import { activeChores } from "@/lib/pending";
import { counted } from "@/lib/text";
import { DEFAULT_TIMEZONE, addDays, isStale, relativeDay, startOfDay } from "@/lib/time";
import {
  type Chore,
  type ChoreShare,
  type ChoreTurn,
  type HouseMember,
  type Share,
  barParts,
  choreState,
  dayText,
  doneText,
  everyText,
  houseToday,
  readChores,
  readDivision,
  readDivisionByChore,
  readMembers,
  readOwners,
  readTurns,
  rows,
  turnText,
} from "@/lib/house";
import { createChore, deleteChore, markDone, undoDone, updateChore } from "./actions";
import { ChoreFields, WhoDoes } from "./chore-fields";

/** How far "Próximos dias" looks, and how far back "Feitas recentemente" goes, today included, with how many rows. */
const AHEAD = 7;
const BACK = 14;
const RECENT = 20;

const PERIODS = { month: { days: 30, label: "30 dias" }, year: { days: 365, label: "12 meses" } };
type Period = keyof typeof PERIODS;

type Done = { id: string; chore_id: string; done_on: string; created_at: string; chores: { title: string }; members: { display_name: string } | null };

/** What every row of a chore needs besides the chore. */
type House = { members: HouseMember[]; owners: Map<string, string | null>; turns: Map<string, ChoreTurn>; userId: string };

/** `all`: the inactive ones too (`inativas=1`); `year`: the division of twelve months (`periodo=12-meses`). */
export async function ChoresView({ session, all, year }: { session: Session; all: boolean; year: boolean }) {
  const { supabase: db, userId } = session;
  const today = houseToday();
  const period: Period = year ? "year" : "month";
  const { days } = PERIODS[period];
  const done = () => db.from("chore_completions").select("id, chore_id, done_on, created_at, chores(title), members(display_name)");

  const [everything, members, owners, turns, shares, byChore, recent, recorded] = await Promise.all([
    all ? readChores(db, true) : activeChores(db),
    readMembers(db),
    readOwners(db),
    readTurns(db),
    readDivision(db, days),
    readDivisionByChore(db, days),
    rows<Done>(
      done().gt("done_on", addDays(today, -BACK)).order("done_on", { ascending: false }).order("created_at", { ascending: false }).limit(RECENT),
      "recent completions",
    ),
    // Recorded today, on either channel: each chore's latest record can still be undone here, whatever its day.
    rows<Done>(
      done().neq("source", "casa").gte("created_at", startOfDay(today, DEFAULT_TIMEZONE).toISOString()).order("created_at", { ascending: false }).limit(50),
      "completions of today",
    ),
  ]);
  const undoable = recorded.filter((r, i, list) => list.findIndex((x) => x.chore_id === r.chore_id) === i);
  const history = [...recent, ...undoable.filter((r) => !recent.some((x) => x.id === r.id))].sort(
    (a, b) => b.done_on.localeCompare(a.done_on) || b.created_at.localeCompare(a.created_at),
  );

  const active = everything.filter((c) => c.is_active);
  // What stands still for too long is behind the bell.
  const still = active.filter((c) => isStale(c.days_until)).length;
  const now = active.filter((c) => c.days_until <= 0 && !isStale(c.days_until));
  const soon = active.filter((c) => c.days_until > 0 && c.days_until <= AHEAD);
  const later = active.filter((c) => c.days_until > AHEAD);
  const inactive = everything.filter((c) => !c.is_active);
  const house: House = { members, owners, turns, userId };

  const address = (to: { all?: boolean; year?: boolean }) => {
    const query = new URLSearchParams([...((to.all ?? all) ? [["inativas", "1"]] : []), ...((to.year ?? year) ? [["periodo", "12-meses"]] : [])]).toString();
    return query ? `/lar?${query}` : "/lar";
  };

  return (
    <>
      <Columns
        mixed
        left={
          <>
            <div className="narrow:order-1">
              <Block title="Agora" opens={{ label: "Nova tarefa", form: <NewChore members={members} /> }}>
                {now.length === 0 ? <Empty>{everything.length === 0 ? "Nenhuma tarefa ainda. Crie a primeira em “Nova tarefa”." : "Nada para agora."}</Empty> : null}
                <Rows>
                  {now.map((c) => (
                    <ChoreRow
                      key={c.chore_id}
                      c={c}
                      house={house}
                      ticks
                      meta={[c.status === "late" ? <Late key="state">{choreState(c.days_until)}</Late> : <b key="state" className="text-ink">hoje</b>, turnText(turns.get(c.chore_id))]}
                    />
                  ))}
                </Rows>
              </Block>
            </div>
            <div className="narrow:order-3">
              <Block title={`Próximos ${AHEAD} dias`}>
                {soon.length === 0 ? <Empty>Nada nos próximos {AHEAD} dias.</Empty> : null}
                <Rows>
                  {soon.map((c) => (
                    <ChoreRow key={c.chore_id} c={c} house={house} lead={<DayMonth date={c.next_due_on} />} meta={[turnText(turns.get(c.chore_id))]} />
                  ))}
                </Rows>
                {soon.length > 0 ? (
                  <p className="text-meta text-muted">“Vez de” e “costuma ser” vêm do histórico de quem fez. Para fixar, edite a tarefa e escolha quem faz.</p>
                ) : null}
              </Block>
            </div>
            <div className="narrow:order-4">
              <Block>
                <Fold label={later.length > 0 ? `Todas as tarefas (${later.length})` : "Todas as tarefas"} open={all} list>
                  {later.length === 0 && inactive.length === 0 ? <Empty>Nenhuma outra tarefa ativa.</Empty> : null}
                  <Rows>
                    {later.map((c) => (
                      <ChoreRow key={c.chore_id} c={c} house={house} ticks meta={[dayText(c.next_due_on), everyText(c.every_days), turnText(turns.get(c.chore_id))]} />
                    ))}
                    {inactive.map((c) => (
                      <ChoreRow key={c.chore_id} c={c} house={house} meta={["inativa", everyText(c.every_days)]} />
                    ))}
                  </Rows>
                  <Link href={address({ all: !all })} scroll={false} className={button.text}>
                    {all ? "Só as ativas" : "Ver inativas"}
                  </Link>
                </Fold>
              </Block>
            </div>
          </>
        }
        right={
          <>
            <div className="narrow:order-2">
              <Division period={period} href={(p) => address({ year: p === "year" })} shares={shares} byChore={byChore} />
            </div>
            <div className="narrow:order-5">
              <Recent history={history} undoable={new Set(undoable.map((r) => r.id))} today={today} />
            </div>
          </>
        }
      />
      {still > 0 ? (
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 text-muted">
          <span>{counted(still, "tarefa parada", "tarefas paradas")} há mais de 15 dias</span>
          <Link href="/pendencias" className={button.text}>
            Rever
          </Link>
        </div>
      ) : null}
    </>
  );
}

/** The first member in ink and the other in grey, by their order and never by who did more; without an author, in the line's colour. */
const partColour = (s: Share, i: number) => (s.member_id === null ? "bg-line" : i === 0 ? "bg-ink" : "bg-control");
const partName = (s: Share) => s.display_name ?? "Sem autor";

function Division({ period, href, shares, byChore }: { period: Period; href: (p: Period) => string; shares: Share[]; byChore: ChoreShare[] }) {
  const parts = barParts(shares.map((s) => s.done));
  const chores = Map.groupBy(byChore, (s) => s.chore_id);
  return (
    <Block
      title="Divisão da casa"
      action={<Segments stay label="Período da divisão" tabs={(Object.keys(PERIODS) as Period[]).map((p) => ({ href: href(p), label: PERIODS[p].label, active: p === period }))} />}
    >
      {byChore.length === 0 ? (
        <Empty>Nenhuma tarefa registrada nos últimos {PERIODS[period].label}.</Empty>
      ) : (
        <>
          <div role="img" aria-label={shares.map((s) => `${partName(s)}: ${doneText(s.done)}`).join("; ")} className="flex h-4 gap-0.5 overflow-hidden rounded-full">
            {shares.map((s, i) => {
              const part = parts[i];
              return part ? <span key={s.member_id ?? ""} className={`basis-0 ${partColour(s, i)}`} style={{ flexGrow: part.share, minWidth: part.least }} /> : null;
            })}
          </div>
          <ul>
            {shares.map((s, i) => (
              <li key={s.member_id ?? ""} className="flex min-h-8 flex-wrap items-center justify-between gap-x-3">
                <span className="flex max-w-full items-center gap-2">
                  <span aria-hidden className={`size-3 shrink-0 rounded-full ${partColour(s, i)}`} />
                  <span className="min-w-0 wrap-anywhere">{partName(s)}</span>
                </span>
                <span className="ml-auto">{doneText(s.done)}</span>
              </li>
            ))}
          </ul>
          <p className="text-meta text-muted">Conta tarefas, não esforço.</p>
          <Fold label="Por tarefa" list>
            <Rows>
              {[...chores].map(([id, of]) => (
                <Row key={id} title={of[0].title} meta={of.map((s) => `${s.display_name ?? "sem autor"} ${s.done}`).join(" · ")} />
              ))}
            </Rows>
          </Fold>
        </>
      )}
    </Block>
  );
}

function Recent({ history, undoable, today }: { history: Done[]; undoable: Set<string>; today: string }) {
  return (
    <Block title="Feitas recentemente">
      {history.length === 0 ? <Empty>Nada nos últimos {BACK} dias.</Empty> : null}
      {[...Map.groupBy(history, (r) => r.done_on)].map(([day, done]) => {
        const near = relativeDay(day, today);
        const name = near === "hoje" || near === "ontem" ? near : dayText(day, "long");
        return (
          <div key={day}>
            <h3 className="pt-1 first-letter:uppercase">{name}</h3>
            <Rows label={name}>
              {done.map((r) => (
                <Row
                  key={r.id}
                  quiet
                  lead={<Ticked />}
                  title={r.chores.title}
                  meta={r.members?.display_name ?? "sem autor"}
                  trail={
                    undoable.has(r.id) ? (
                      <NoticeForm action={undoDone} submit={<SubmitButton kind="text">Desfazer</SubmitButton>}>
                        <input type="hidden" name="id" value={r.id} />
                      </NoticeForm>
                    ) : null
                  }
                />
              ))}
            </Rows>
          </div>
        );
      })}
    </Block>
  );
}

function NewChore({ members }: { members: HouseMember[] }) {
  return (
    <NoticeForm action={createChore} submit={<SubmitButton className="self-end">Criar</SubmitButton>}>
      <Field label="Tarefa">
        <input data-focus name="title" required maxLength={120} className={inputClass} />
      </Field>
      <div className={pairClass}>
        <Field label="A cada quantos dias">
          <input type="number" name="every_days" required min={1} max={730} defaultValue={7} className={inputClass} />
        </Field>
        <WhoDoes members={members} />
      </div>
      <CheckField name="due_today" value="1">
        Vence hoje
      </CheckField>
    </NoticeForm>
  );
}

/** `ticks`: its leading slot is the Tick; a row with another `lead` is marked as done from its menu. */
function ChoreRow({ c, house, ticks = false, lead, meta }: { c: Chore; house: House; ticks?: boolean; lead?: React.ReactNode; meta: React.ReactNode[] }) {
  const said = meta.filter(Boolean);
  return (
    <Row
      quiet={!c.is_active}
      lead={ticks ? <Tick kind="chore" id={c.chore_id} title={c.title} /> : lead}
      title={c.title}
      meta={said.length > 0 ? said.map((m, i) => (i === 0 ? m : <span key={i}> · {m}</span>)) : null}
      opens={{
        look: "more",
        label: `Mais opções: ${c.title}`,
        form: (
          <div className="flex flex-col">
            {c.is_active ? (
              <Fold label={ticks ? "Outra pessoa ou outro dia" : "Registrar como feita"}>
                <NoticeForm action={markDone} said="Tarefa registrada." submit={<SubmitButton className="self-end">Registrar</SubmitButton>}>
                  <input type="hidden" name="id" value={c.chore_id} />
                  <div className={pairClass}>
                    <Field label="Quem fez">
                      <Select name="by" options={Object.fromEntries(house.members.map((m) => [m.id, m.display_name]))} value={house.userId} />
                    </Field>
                    <Field label="Dia">
                      <input type="date" name="on" required max={houseToday()} defaultValue={houseToday()} className={inputClass} />
                    </Field>
                  </div>
                </NoticeForm>
              </Fold>
            ) : null}
            <div>
              <EditDialog
                look="link"
                title="Editar tarefa"
                action={updateChore}
                remove={{ action: deleteChore, id: c.chore_id, also: "Apaga também o histórico dela." }}
                fields={<ChoreFields c={c} members={house.members} owner={house.owners.get(c.chore_id)} />}
              >
                Editar
              </EditDialog>
            </div>
          </div>
        ),
      }}
    />
  );
}
