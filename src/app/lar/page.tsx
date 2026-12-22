import Link from "next/link";
import type { Metadata } from "next";
import { AddRow } from "@/components/add-row";
import { Block, DayMonth, Empty, Late, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/disclosure";
import { CheckField, Field, Select, inputClass, pairClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { Columns, Page, PageHead } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { Tick, Ticked } from "@/components/tick";
import { HouseTabs } from "../views";
import { type Session, requireSession } from "@/lib/session";
import { DEFAULT_TIMEZONE, localParts, startOfDay } from "@/lib/time";
import { DATE_KINDS, oneOf } from "@/lib/vocab";
import {
  type Chore,
  type HouseDate,
  type HouseMember,
  choreState,
  dateText,
  dayText,
  daysLeft,
  everyText,
  houseToday,
  kindLabel,
  lastTime,
  readChores,
  readDates,
  readList,
  readMembers,
  rows,
} from "@/lib/house";
import {
  addToList,
  createChore,
  deleteChore,
  deleteDate,
  deleteItem,
  markDone,
  returnToList,
  undoDone,
  updateChore,
  writeDate,
} from "./actions";

export const metadata: Metadata = { title: "Casa · My Brain" };

const VIEWS = ["tarefas", "compras", "datas"] as const;
const YES_NO = { "1": "Sim", "0": "Não" };
const YEARLY = { "1": "Todo ano", "0": "Uma vez" };

export default async function HousePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession();
  const sp = await searchParams;
  const view = oneOf(VIEWS, sp.ver) ?? "tarefas";

  const { supabase: db } = session;
  const opens = {
    tarefas: { label: "Nova tarefa", form: <NewChore /> },
    compras: { label: "Novo item", form: <NewItem /> },
    datas: { label: "Nova data", form: <DateForm /> },
  }[view];

  return (
    <Page>
      <PageHead title="Casa" opens={opens} />
      <HouseTabs />

      {view === "tarefas" ? <ChoresView session={session} all={sp.inativas === "1"} /> : null}
      {view === "compras" ? <ShoppingView db={db} timezone={session.timezone} /> : null}
      {view === "datas" ? <DatesView dates={await readDates(db)} /> : null}
    </Page>
  );
}

type Recorded = { id: string; chore_id: string; done_on: string; chores: { title: string }; members: { display_name: string } | null };

async function ChoresView({ session, all }: { session: Session; all: boolean }) {
  const { supabase: db, userId } = session;
  const [chores, members, { data }] = await Promise.all([
    readChores(db, all),
    readMembers(db),
    // Recorded today, on either channel: each chore's latest record can still be undone here.
    db
      .from("chore_completions")
      .select("id, chore_id, done_on, chores(title), members(display_name)")
      .neq("source", "casa")
      .gte("created_at", startOfDay(houseToday(), DEFAULT_TIMEZONE).toISOString())
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const recorded = ((data ?? []) as unknown as Recorded[]).filter((r, i, list) => list.findIndex((x) => x.chore_id === r.chore_id) === i);
  const inactive = chores.filter((c) => !c.is_active);

  return (
    <>
      <Block title="Tarefas" action={<Link href={all ? "/lar" : "/lar?inativas=1"} className={button.text}>{all ? "Só as ativas" : "Ver inativas"}</Link>}>
        {chores.length === 0 ? <Empty>Nenhuma tarefa ainda. Crie a primeira em “Nova tarefa”.</Empty> : null}
        <Rows>
          {[...chores.filter((c) => c.is_active), ...inactive].map((c) => (
            <ChoreRow key={c.chore_id} c={c} members={members} userId={userId} />
          ))}
        </Rows>
      </Block>

      {recorded.length > 0 ? (
        <Block title="Registradas hoje">
          <Rows>
            {recorded.map((r) => (
              <Row
                key={r.id}
                quiet
                lead={<Ticked />}
                title={<span className="line-through decoration-1">{r.chores.title}</span>}
                meta={[r.members?.display_name, r.done_on === houseToday() ? "hoje" : dayText(r.done_on)].filter(Boolean).join(" · ")}
                trail={
                  <NoticeForm action={undoDone} submit={<SubmitButton kind="text">Desfazer</SubmitButton>}>
                    <input type="hidden" name="id" value={r.id} />
                  </NoticeForm>
                }
              />
            ))}
          </Rows>
        </Block>
      ) : null}
    </>
  );
}

function NewChore() {
  return (
    <NoticeForm action={createChore} submit={<SubmitButton className="self-end">Criar</SubmitButton>}>
      <Field label="Tarefa">
        <input data-focus name="title" required maxLength={120} className={inputClass} />
      </Field>
      <Field label="A cada quantos dias">
        <input type="number" name="every_days" required min={1} max={730} defaultValue={7} className={inputClass} />
      </Field>
      <CheckField name="due_today" value="1">
        Vence hoje
      </CheckField>
    </NoticeForm>
  );
}

function ChoreRow({ c, members, userId }: { c: Chore; members: HouseMember[]; userId: string }) {
  const last = lastTime(c);
  const state = c.is_active ? choreState(c.days_until) : "inativa";
  return (
    <Row
      quiet={!c.is_active}
      lead={c.is_active ? <Tick kind="chore" id={c.chore_id} title={c.title} /> : null}
      title={c.title}
      meta={
        <>
          {c.is_active && c.status === "late" ? <Late>{state}</Late> : <span className={c.status === "today" ? "font-bold text-ink" : ""}>{state}</span>} ·{" "}
          {everyText(c.every_days)} · {last ? `última vez: ${last}` : "nenhum registro ainda"}
        </>
      }
      opens={{
        look: "more",
        label: `Mais opções: ${c.title}`,
        form: (
          <div className="flex flex-col">
            {c.is_active ? (
              <Fold label="Outra pessoa ou outro dia">
                <NoticeForm action={markDone} said="Tarefa registrada." submit={<SubmitButton className="self-end">Registrar</SubmitButton>}>
                  <input type="hidden" name="id" value={c.chore_id} />
                  <div className={pairClass}>
                    <Field label="Quem fez">
                      <Select name="by" options={Object.fromEntries(members.map((m) => [m.id, m.display_name]))} value={userId} />
                    </Field>
                    <Field label="Dia">
                      <input type="date" name="on" required max={houseToday()} defaultValue={houseToday()} className={inputClass} />
                    </Field>
                  </div>
                </NoticeForm>
              </Fold>
            ) : null}
            <Fold label="Editar">
              <div className="flex flex-col gap-4">
                {/* Mounted again when anything saved changes, a Tick included, so the fields show what is saved. */}
                <NoticeForm
                  key={`${c.title}|${c.every_days}|${c.next_due_on}|${c.is_active}`}
                  action={updateChore}
                  submit={<SubmitButton className="self-end">Salvar</SubmitButton>}
                >
                  <input type="hidden" name="id" value={c.chore_id} />
                  <Field label="Tarefa">
                    <input name="title" defaultValue={c.title} required maxLength={120} className={inputClass} />
                  </Field>
                  <div className={pairClass}>
                    <Field label="A cada quantos dias">
                      <input type="number" name="every_days" defaultValue={c.every_days} required min={1} max={730} className={inputClass} />
                    </Field>
                    <Field label="Próximo vencimento">
                      <input type="date" name="next_due_on" defaultValue={c.next_due_on} required className={inputClass} />
                    </Field>
                    <Field label="Ativa">
                      <Select name="is_active" options={YES_NO} value={c.is_active ? "1" : "0"} />
                    </Field>
                  </div>
                </NoticeForm>
                <DeleteForm action={deleteChore} id={c.chore_id} confirmLabel="Toque de novo: apaga a tarefa e o histórico dela" />
              </div>
            </Fold>
          </div>
        ),
      }}
    />
  );
}

/** `at="end"`: the last row of the list, a field and a round "+". */
function NewItem({ at }: { at?: "end" }) {
  const name = <input data-focus={at ? undefined : ""} name="name" required maxLength={120} placeholder="Item" aria-label="Item" className={`${inputClass} flex-1 basis-32`} />;
  const quantity = <input name="quantity" maxLength={60} placeholder="Quantidade" aria-label="Quantidade" className={`${inputClass} max-w-full flex-none basis-30`} />;
  return at ? (
    <AddRow action={addToList} label="Adicionar o item">
      {name}
      {quantity}
    </AddRow>
  ) : (
    <NoticeForm action={addToList} submit={<SubmitButton className="self-end">Adicionar</SubmitButton>}>
      <div className="flex flex-wrap gap-3">
        {name}
        {quantity}
      </div>
    </NoticeForm>
  );
}

async function ShoppingView({ db, timezone }: { db: Session["supabase"]; timezone: string }) {
  const [open, bought] = await Promise.all([
    readList(db),
    rows<{ id: string; name: string; quantity: string | null; bought_at: string }>(
      db.from("shopping_items").select("id, name, quantity, bought_at").not("bought_at", "is", null).order("bought_at", { ascending: false }).limit(20),
      "bought items",
    ),
  ]);
  return (
    <Columns
      left={
        <Block title="Lista">
          {open.length === 0 ? <Empty>Nada na lista. Escreva o primeiro item aqui embaixo.</Empty> : null}
          <Rows>
            {open.map((i) => (
              <Row key={i.id} lead={<Tick kind="item" id={i.id} title={i.name} />} title={i.name} meta={i.quantity} />
            ))}
            <li className="pt-3">
              <NewItem at="end" />
            </li>
          </Rows>
        </Block>
      }
      right={
        bought.length > 0 ? (
          <Block>
            <Fold label="Ver comprados">
              <ul className="divide-y divide-line">
                {bought.map((i) => (
                  <li key={i.id} className="flex flex-col gap-1 py-2">
                    <span className="text-muted line-through decoration-1 wrap-anywhere">
                      {i.name}
                      <span className="inline-block w-full text-meta">{[i.quantity, dayText(localParts(i.bought_at, timezone).date)].filter(Boolean).join(" · ")}</span>
                    </span>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <NoticeForm action={returnToList} submit={<SubmitButton kind="text">Voltar para a lista</SubmitButton>}>
                        <input type="hidden" name="id" value={i.id} />
                      </NoticeForm>
                      <DeleteForm action={deleteItem} id={i.id} confirmLabel="Excluir mesmo?" />
                    </div>
                  </li>
                ))}
              </ul>
            </Fold>
          </Block>
        ) : null
      }
    />
  );
}

function DatesView({ dates }: { dates: HouseDate[] }) {
  return (
    <Block title="Datas">
      {dates.length === 0 ? <Empty>Nenhuma data ainda. Guarde a primeira em “Nova data”.</Empty> : null}
      <Rows>
        {dates.map((d) => (
          <Row
            key={d.date_id}
            lead={<DayMonth date={d.next_on} />}
            title={d.title}
            meta={
              <>
                <span className={d.days_until === 0 ? "font-bold text-ink" : ""}>{daysLeft(d.days_until)}</span> · {dateText(d)} · {kindLabel(d.kind)}
              </>
            }
            opens={{
              look: "edit",
              label: `Editar: ${d.title}`,
              form: (
                <div className="flex flex-col gap-4">
                  <DateForm key={`${d.title}|${d.event_date}|${d.is_yearly}|${d.kind}|${d.notify_days_before}`} d={d} />
                  <DeleteForm action={deleteDate} id={d.date_id} />
                </div>
              ),
            }}
          />
        ))}
      </Rows>
    </Block>
  );
}

function DateForm({ d }: { d?: HouseDate }) {
  return (
    <NoticeForm action={writeDate} submit={<SubmitButton className="self-end">{d ? "Salvar" : "Criar"}</SubmitButton>}>
      <input type="hidden" name="id" value={d?.date_id ?? ""} />
      <Field label="Título">
        <input name="title" defaultValue={d?.title} required maxLength={120} className={inputClass} />
      </Field>
      <div className={pairClass}>
        <Field label="Data">
          <input type="date" name="event_date" defaultValue={d?.event_date} required className={inputClass} />
        </Field>
        <Field label="Repete">
          <Select name="is_yearly" options={YEARLY} value={d?.is_yearly === false ? "0" : "1"} />
        </Field>
        <Field label="Tipo">
          <Select name="kind" options={DATE_KINDS} value={d?.kind ?? "birthday"} />
        </Field>
        <Field label="Avisar quantos dias antes">
          <input
            type="number"
            name="notify_days_before"
            defaultValue={d?.notify_days_before ?? 7}
            required
            min={0}
            max={60}
            className={inputClass}
          />
        </Field>
      </div>
    </NoticeForm>
  );
}
