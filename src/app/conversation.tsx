import Link from "next/link";
import type { Session } from "@/lib/session";
import type { MessageData } from "@/lib/ai/agent";
import { formatDate, formatDateTime } from "@/lib/time";
import { fold, formatMoney, methodLabel, monthLabel, shortDate } from "@/lib/finance";
import { HOUSE_KEYS, type HouseIds, houseLabels, readList } from "@/lib/house";
import { usChips } from "@/lib/us";
import { confirmProposal, dismissProposal, restoreItem, undoEntry, undoHouseChip, undoPlan, undoReminder, undoTransaction, undoUsChip } from "./actions";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { ScrollToLatest } from "./scroll-to-latest";

type Message = { id: string; role: string; content: string; data: MessageData };

const chip = "flex items-center justify-between gap-3 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm";
const undoBtn = "shrink-0 text-neutral-700 underline";

const HOUSE_UNDONE = {
  completions: "Registro da tarefa desfeito.",
  chores: "Tarefa desfeita.",
  items: "Item desfeito.",
  bought: "Compra desfeita.",
  dates: "Data desfeita.",
};

/** The current conversation, with a chip for every saved entry and created reminder, and the answer's sources. */
export async function Conversation({ session, conversationId }: { session: Session; conversationId: string }) {
  const db = session.supabase;
  const { data } = await db
    .from("messages")
    .select("id, role, content, data")
    .eq("conversation_id", conversationId)
    .in("role", ["user", "assistant"])
    .order("created_at")
    .limit(100);
  const messages = (data ?? []) as Message[];

  const all = (key: keyof MessageData) => [
    ...new Set(messages.flatMap((m) => (Array.isArray(m.data?.[key]) ? (m.data[key] as string[]) : []))),
  ];
  const entryIds = [...new Set([...all("entries"), ...all("sources")])];
  const proposalIds = all("proposals");

  const transactionIds = all("transactions");
  const planIds = all("plans");

  const [house, usChip, list, entries, proposals, transactions, plans] = await Promise.all([
    houseLabels(db, Object.fromEntries(HOUSE_KEYS.map((k) => [k, all(k)])) as HouseIds),
    usChips(db, messages.flatMap((m) => m.data?.us ?? [])),
    messages.some((m) => m.data?.removed?.length) ? readList(db) : [],
    entryIds.length ? db.from("entries").select("id, summary, occurred_at").in("id", entryIds) : { data: [] },
    proposalIds.length
      ? db.from("pending_actions").select("id, payload, status, result").in("id", proposalIds)
      : { data: [] },
    transactionIds.length
      ? db.from("transactions").select("id, description, amount, occurred_on, payment_method, categories(name)").in("id", transactionIds)
      : { data: [] },
    planIds.length
      ? db.from("installment_plans").select("id, description, installments, transactions(amount, occurred_on, installment_number)").in("id", planIds)
      : { data: [] },
  ]);
  const reminderIds = [
    ...all("reminders"),
    ...(proposals.data ?? []).map((p) => (p.result as { reminder_id?: string } | null)?.reminder_id).filter(Boolean),
  ] as string[];
  const reminders = reminderIds.length
    ? await db.from("reminders").select("id, title, due_at").in("id", reminderIds)
    : { data: [] };

  const entryById = new Map((entries.data ?? []).map((e) => [e.id as string, e]));
  const reminderById = new Map((reminders.data ?? []).map((r) => [r.id as string, r]));
  const proposalById = new Map((proposals.data ?? []).map((p) => [p.id as string, p]));
  type Tx = { id: string; description: string; amount: number; occurred_on: string; payment_method: string | null; categories: { name: string } | null };
  type Plan = { id: string; description: string; installments: number; transactions: { amount: number; occurred_on: string; installment_number: number }[] };
  const transactionById = new Map(((transactions.data ?? []) as unknown as Tx[]).map((t) => [t.id, t]));
  const planById = new Map(((plans.data ?? []) as unknown as Plan[]).map((p) => [p.id, p]));
  const tz = session.timezone;

  const reminderChip = (id: string) => {
    const r = reminderById.get(id);
    return r ? (
      <form key={id} action={undoReminder} className={chip}>
        <input type="hidden" name="id" value={id} />
        <span>
          Lembrete: {r.title} · {formatDateTime(r.due_at, tz)}
        </span>
        <SubmitButton className={undoBtn}>Desfazer</SubmitButton>
      </form>
    ) : (
      <p key={id} className={`${chip} text-neutral-500`}>
        Lembrete desfeito.
      </p>
    );
  };

  return (
    <ol className="flex flex-col gap-3 wrap-anywhere">
      {messages.map((m) =>
        m.role === "user" ? (
          <li key={m.id} className="ml-8 self-end whitespace-pre-wrap rounded-lg bg-neutral-900 px-3 py-2 text-white">
            {m.content}
          </li>
        ) : (
          <li key={m.id} className="mr-8 flex flex-col gap-2">
            <p className="whitespace-pre-wrap">{m.content}</p>

            {(m.data?.entries ?? []).map((id) => {
              const e = entryById.get(id);
              return e ? (
                <form key={id} action={undoEntry} className={chip}>
                  <input type="hidden" name="id" value={id} />
                  <Link href={`/registros?id=${id}`} className="min-w-0">
                    Salvo: {e.summary ?? "registro"} · {formatDate(e.occurred_at, tz)}
                  </Link>
                  <SubmitButton className={undoBtn}>Desfazer</SubmitButton>
                </form>
              ) : (
                <p key={id} className={`${chip} text-neutral-500`}>
                  Registro desfeito.
                </p>
              );
            })}

            {(m.data?.reminders ?? []).map(reminderChip)}

            {(m.data?.transactions ?? []).map((id) => {
              const t = transactionById.get(id);
              return t ? (
                <form key={id} action={undoTransaction} className={chip}>
                  <input type="hidden" name="id" value={id} />
                  <span className="min-w-0">
                    Lançado: {t.description} · {formatMoney(Number(t.amount))} · {t.categories?.name ?? "—"}
                    {t.payment_method ? ` · ${methodLabel(t.payment_method)}` : ""} · {shortDate(t.occurred_on)}
                  </span>
                  <SubmitButton className={undoBtn}>Desfazer</SubmitButton>
                </form>
              ) : (
                <p key={id} className={`${chip} text-neutral-500`}>
                  Lançamento desfeito.
                </p>
              );
            })}

            {(m.data?.plans ?? []).map((id) => {
              const p = planById.get(id);
              const rows = [...(p?.transactions ?? [])].sort((a, b) => a.installment_number - b.installment_number);
              return p && rows.length > 0 ? (
                <form key={id} action={undoPlan} className={chip}>
                  <input type="hidden" name="id" value={id} />
                  <span className="min-w-0">
                    Parcelado: {p.description} · {rows.length}× {formatMoney(Number(rows[rows.length - 1].amount))} · até{" "}
                    {monthLabel(rows[rows.length - 1].occurred_on.slice(0, 7))}
                  </span>
                  <SubmitButton className={undoBtn}>Desfazer</SubmitButton>
                </form>
              ) : (
                <p key={id} className={`${chip} text-neutral-500`}>
                  Parcelamento desfeito.
                </p>
              );
            })}

            {HOUSE_KEYS.flatMap((key) =>
              (m.data?.[key] ?? []).map((id) => {
                const label = house[key].get(id);
                return label ? (
                  <NoticeForm key={`${key}-${id}`} action={undoHouseChip} className={`${chip} flex-wrap`}>
                    <input type="hidden" name="key" value={key} />
                    <input type="hidden" name="id" value={id} />
                    <span className="min-w-0 flex-1 break-words">{label}</span>
                    <SubmitButton className={undoBtn}>Desfazer</SubmitButton>
                  </NoticeForm>
                ) : (
                  <p key={`${key}-${id}`} className={`${chip} text-neutral-500`}>
                    {HOUSE_UNDONE[key]}
                  </p>
                );
              }),
            )}

            {(m.data?.us ?? []).map((done, at) => {
              const c = usChip(done);
              return "undone" in c ? (
                <p key={`us-${at}`} className={`${chip} text-neutral-500`}>
                  {c.undone}
                </p>
              ) : (
                <form key={`us-${at}`} action={undoUsChip} className={chip}>
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="at" value={at} />
                  <Link href={c.href} className="min-w-0 break-words">
                    {c.text}
                  </Link>
                  <SubmitButton className={undoBtn}>Desfazer</SubmitButton>
                </form>
              );
            })}

            {(m.data?.removed ?? []).map((item) =>
              list.some((i) => fold(i.name) === fold(item.name)) ? (
                <p key={item.name} className={`${chip} text-neutral-500`}>
                  De volta à lista: {item.name}
                </p>
              ) : (
                <form key={item.name} action={restoreItem} className={chip}>
                  <input type="hidden" name="name" value={item.name} />
                  <input type="hidden" name="quantity" value={item.quantity ?? ""} />
                  <span className="min-w-0 break-words">Tirado da lista: {item.name}</span>
                  <SubmitButton className={undoBtn}>Desfazer</SubmitButton>
                </form>
              ),
            )}

            {(m.data?.proposals ?? []).map((id) => {
              const p = proposalById.get(id);
              if (!p) return null;
              const payload = p.payload as { title: string; due_at: string };
              const created = (p.result as { reminder_id?: string } | null)?.reminder_id;
              if (p.status === "confirmed" && created) return reminderChip(created);
              if (p.status !== "proposed") {
                return (
                  <p key={id} className={`${chip} text-neutral-500`}>
                    Sugestão dispensada: {payload.title}
                  </p>
                );
              }
              return (
                <div key={id} className="flex flex-col gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm">
                  <p>
                    Criar lembrete? <strong>{payload.title}</strong> · {formatDateTime(payload.due_at, tz)}
                  </p>
                  <div className="flex gap-2">
                    <form action={confirmProposal}>
                      <input type="hidden" name="id" value={id} />
                      <SubmitButton className="rounded-md bg-neutral-900 px-3 py-1 text-white">Criar</SubmitButton>
                    </form>
                    <form action={dismissProposal}>
                      <input type="hidden" name="id" value={id} />
                      <SubmitButton className="rounded-md border border-neutral-300 px-3 py-1">Dispensar</SubmitButton>
                    </form>
                  </div>
                </div>
              );
            })}

            {(m.data?.sources ?? []).length > 0 ? (
              <div className="flex flex-col gap-1 text-sm">
                <span className="text-neutral-500">Fontes</span>
                {(m.data.sources ?? []).map((id) => {
                  const e = entryById.get(id);
                  return e ? (
                    <Link key={id} href={`/registros?id=${id}`} className="text-blue-700 underline">
                      {formatDate(e.occurred_at, tz)} · {e.summary ?? "registro"}
                    </Link>
                  ) : null;
                })}
              </div>
            ) : null}
          </li>
        ),
      )}
      {/* Renders nothing; scrolls the page to the latest message. */}
      <ScrollToLatest count={messages.length} />
    </ol>
  );
}
