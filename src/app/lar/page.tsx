import Link from "next/link";
import type { Metadata } from "next";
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
} from "@/lib/house";
import { Nav } from "@/components/nav";
import { ConfirmButton } from "@/components/confirm-button";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import {
  addToList,
  createChore,
  deleteChore,
  deleteDate,
  deleteItem,
  markBought,
  markDone,
  returnToList,
  undoDone,
  updateChore,
  writeDate,
} from "./actions";

export const metadata: Metadata = { title: "Casa · My Brain" };

const VIEWS = { tarefas: "Tarefas", compras: "Compras", datas: "Datas" } as const;
const YES_NO = { "1": "Sim", "0": "Não" };
const YEARLY = { "1": "Todo ano", "0": "Uma vez" };

const card = "rounded-lg border border-neutral-200";
const quiet = "rounded-md border border-neutral-300 px-3 py-1 text-sm";
const save = "self-end rounded-md bg-neutral-900 px-4 py-1.5 text-white";
const summary = "cursor-pointer px-3 py-1.5 text-sm text-neutral-600";

export default async function HousePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession();
  const sp = await searchParams;
  const view = oneOf(Object.keys(VIEWS) as (keyof typeof VIEWS)[], sp.ver) ?? "tarefas";

  return (
    <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
      <Nav />
      <h1 className="text-2xl font-semibold">Casa</h1>
      <div className="flex gap-4 border-b border-neutral-200 text-sm">
        {Object.entries(VIEWS).map(([k, label]) => (
          <Link
            key={k}
            href={k === "tarefas" ? "/lar" : `/lar?ver=${k}`}
            aria-current={k === view ? "page" : undefined}
            className={`-mb-px border-b-2 pb-1.5 ${k === view ? "border-neutral-900 font-medium" : "border-transparent text-neutral-600"}`}
          >
            {label}
          </Link>
        ))}
      </div>

      {view === "tarefas" ? <ChoresView session={session} all={sp.inativas === "1"} /> : null}
      {view === "compras" ? <ShoppingView session={session} /> : null}
      {view === "datas" ? <DatesView session={session} /> : null}
    </main>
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
      {recorded.length > 0 ? (
        <section className="flex flex-col gap-1 rounded-lg bg-neutral-50 px-3 py-2 text-sm">
          <h2 className="font-medium">Registradas hoje</h2>
          {recorded.map((r) => (
            <form key={r.id} action={undoDone} className="flex items-center justify-between gap-3">
              <input type="hidden" name="id" value={r.id} />
              <span className="min-w-0 break-words">
                {[r.chores.title, r.members?.display_name, r.done_on === houseToday() ? null : dayText(r.done_on)].filter(Boolean).join(" · ")}
              </span>
              <SubmitButton className="shrink-0 underline">Desfazer</SubmitButton>
            </form>
          ))}
        </section>
      ) : null}

      {chores.length === 0 ? <p className="text-neutral-500">Nenhuma tarefa ainda.</p> : null}
      <ul className="flex flex-col gap-2">
        {[...chores.filter((c) => c.is_active), ...inactive].map((c) => (
          <ChoreCard key={c.chore_id} c={c} members={members} userId={userId} />
        ))}
      </ul>

      <Link href={all ? "/lar" : "/lar?inativas=1"} className="self-end text-sm underline">
        {all ? "Só as ativas" : "Mostrar também as inativas"}
      </Link>

      <details className={card}>
        <summary className={summary}>Nova tarefa</summary>
        <NoticeForm action={createChore} className="flex flex-col gap-2 px-3 pb-3">
          <Field label="Tarefa">
            <input name="title" required maxLength={120} className={inputClass} />
          </Field>
          <Field label="A cada quantos dias">
            <input type="number" name="every_days" required min={1} max={730} defaultValue={7} className={inputClass} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="due_today" value="1" />
            Vence hoje
          </label>
          <SubmitButton className={save}>Criar</SubmitButton>
        </NoticeForm>
      </details>
    </>
  );
}

function ChoreCard({ c, members, userId }: { c: Chore; members: HouseMember[]; userId: string }) {
  const last = lastTime(c);
  return (
    <li className={card}>
      <div className="flex items-start justify-between gap-3 px-3 py-2">
        <div className="flex min-w-0 flex-col">
          <span className="break-words">{c.title}</span>
          <span className="text-xs text-neutral-500">
            {everyText(c.every_days)} ·{" "}
            {c.is_active ? (
              <span className={c.status === "late" ? "text-red-700" : c.status === "today" ? "font-medium text-neutral-900" : ""}>
                {choreState(c.days_until)}
              </span>
            ) : (
              "inativa"
            )}
          </span>
          <span className="text-xs text-neutral-500">{last ? `última vez: ${last}` : "nenhum registro ainda"}</span>
        </div>
        {c.is_active ? (
          <NoticeForm action={markDone} className="shrink-0">
            <input type="hidden" name="id" value={c.chore_id} />
            <SubmitButton className={quiet}>Feita</SubmitButton>
          </NoticeForm>
        ) : null}
      </div>

      {c.is_active ? (
        <details className="border-t border-neutral-200">
          <summary className={summary}>Outra pessoa ou outro dia</summary>
          <NoticeForm action={markDone} className="flex flex-col gap-2 px-3 pb-3">
            <input type="hidden" name="id" value={c.chore_id} />
            <div className={pairClass}>
              <Field label="Quem fez">
                <Select name="by" options={Object.fromEntries(members.map((m) => [m.id, m.display_name]))} value={userId} />
              </Field>
              <Field label="Dia">
                <input type="date" name="on" required max={houseToday()} defaultValue={houseToday()} className={inputClass} />
              </Field>
            </div>
            <SubmitButton className={save}>Registrar</SubmitButton>
          </NoticeForm>
        </details>
      ) : null}

      <details className="border-t border-neutral-200">
        <summary className={summary}>Editar</summary>
        <div className="flex flex-col gap-3 px-3 pb-3">
          {/* Mounted again when anything saved changes, "Feita" included, so the fields show what is saved. */}
          <NoticeForm
            key={`${c.title}|${c.every_days}|${c.next_due_on}|${c.is_active}`}
            action={updateChore}
            className="flex flex-col gap-2"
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
            <SubmitButton className={save}>Salvar</SubmitButton>
          </NoticeForm>
          <form action={deleteChore} className="self-start">
            <input type="hidden" name="id" value={c.chore_id} />
            <ConfirmButton confirmLabel="Toque de novo: apaga a tarefa e o histórico dela" />
          </form>
        </div>
      </details>
    </li>
  );
}

async function ShoppingView({ session }: { session: Session }) {
  const { supabase: db, timezone } = session;
  const [open, { data: bought }] = await Promise.all([
    readList(db),
    db
      .from("shopping_items")
      .select("id, name, quantity, bought_at")
      .not("bought_at", "is", null)
      .order("bought_at", { ascending: false })
      .limit(20),
  ]);
  return (
    <>
      <NoticeForm action={addToList} className="flex flex-wrap items-end gap-2">
        <input name="name" required maxLength={120} placeholder="Item" aria-label="Item" className={`${inputClass} flex-1 basis-32`} />
        <input name="quantity" maxLength={60} placeholder="Quantidade" aria-label="Quantidade" className={`${inputClass} flex-1 basis-24`} />
        <SubmitButton className="rounded-md bg-neutral-900 px-4 py-2 text-sm text-white">Adicionar</SubmitButton>
      </NoticeForm>

      {open.length === 0 ? <p className="text-neutral-500">Nada na lista.</p> : null}
      <ul className="flex flex-col gap-2">
        {open.map((i) => (
          <li key={i.id} className={card}>
            <form action={markBought} className="flex items-center justify-between gap-3 px-3 py-2">
              <input type="hidden" name="id" value={i.id} />
              <span className="min-w-0 break-words">
                {i.name}
                {i.quantity ? <span className="text-neutral-500"> · {i.quantity}</span> : null}
              </span>
              <SubmitButton className={`shrink-0 ${quiet}`}>Comprado</SubmitButton>
            </form>
          </li>
        ))}
      </ul>

      {(bought ?? []).length > 0 ? (
        <details className={card}>
          <summary className={summary}>Comprados</summary>
          <ul className="flex flex-col gap-3 px-3 pb-3">
            {(bought ?? []).map((i) => (
              <li key={i.id} className="flex flex-col gap-1 text-sm">
                <span className="break-words text-neutral-500">
                  {[i.name, i.quantity, dayText(localParts(i.bought_at, timezone).date)].filter(Boolean).join(" · ")}
                </span>
                <div className="flex items-start justify-between gap-3">
                  <NoticeForm action={returnToList}>
                    <input type="hidden" name="id" value={i.id} />
                    <SubmitButton className="underline">Voltar para a lista</SubmitButton>
                  </NoticeForm>
                  <form action={deleteItem} className="shrink-0">
                    <input type="hidden" name="id" value={i.id} />
                    <ConfirmButton confirmLabel="Excluir mesmo?" />
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}

async function DatesView({ session }: { session: Session }) {
  const dates = await readDates(session.supabase);
  return (
    <>
      {dates.length === 0 ? <p className="text-neutral-500">Nenhuma data ainda.</p> : null}
      <ul className="flex flex-col gap-2">
        {dates.map((d) => (
          <li key={d.date_id} className={card}>
            <div className="flex flex-col px-3 py-2">
              <span className="break-words">{d.title}</span>
              <span className="text-xs text-neutral-500">
                {dateText(d)} · <span className={d.days_until === 0 ? "font-medium text-neutral-900" : ""}>{daysLeft(d.days_until)}</span> ·{" "}
                {kindLabel(d.kind)}
              </span>
            </div>
            <details className="border-t border-neutral-200">
              <summary className={summary}>Editar</summary>
              <div className="flex flex-col gap-3 px-3 pb-3">
                <DateForm key={`${d.title}|${d.event_date}|${d.is_yearly}|${d.kind}|${d.notify_days_before}`} d={d} />
                <form action={deleteDate} className="self-start">
                  <input type="hidden" name="id" value={d.date_id} />
                  <ConfirmButton />
                </form>
              </div>
            </details>
          </li>
        ))}
      </ul>
      <details className={card}>
        <summary className={summary}>Nova data</summary>
        <div className="px-3 pb-3">
          <DateForm />
        </div>
      </details>
    </>
  );
}

function DateForm({ d }: { d?: HouseDate }) {
  return (
    <NoticeForm action={writeDate} className="flex flex-col gap-2">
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
      <SubmitButton className={save}>{d ? "Salvar" : "Criar"}</SubmitButton>
    </NoticeForm>
  );
}
