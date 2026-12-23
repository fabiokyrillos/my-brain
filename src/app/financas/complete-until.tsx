"use client";

import { EditDialog } from "@/components/edit-dialog";
import { Field, Select, monthClass } from "@/components/fields";
import { Notice } from "@/components/notice";
import { completeMonths, monthLabel } from "@/lib/finance";
import { moveCompleteUntil } from "./actions";

/** What the dialog shows: the last day of the complete records, today, and when the latest imported invoice is due. */
export type Completeness = { until: string; today: string; invoice: string | null };

/** Saves the month that was chosen; the way back puts the earlier one again. */
async function save(_: string | null, form: FormData) {
  const month = String(form.get("month") ?? "");
  const moved = await moveCompleteUntil(month);
  if ("error" in moved) return moved.error;
  const { before } = moved;
  const back = async () => {
    const undone = await moveCompleteUntil(before, month);
    return "error" in undone ? undone.error : null;
  };
  return { done: { text: `Registros completos até ${monthLabel(month)}`, undo: before === month ? undefined : back } };
}

/** "Registros completos": until which month everything is launched, moved by the person and by nothing else. */
export function CompleteUntil({ until, today, invoice, look = "link", children }: Completeness & { look?: "link" | "line"; children: React.ReactNode }) {
  const saved = until.slice(0, 7);
  return (
    <EditDialog
      look={look}
      name={look === "link" ? "Mudar até que mês os registros estão completos" : undefined}
      title="Registros completos"
      action={save}
      about={<p>Até que mês tudo o que vocês gastaram e receberam já está lançado? Depois desse mês, os números vêm com o aviso e não entram nas comparações.</p>}
      fields={
        <Field label="Completos até o fim de">
          <Select name="month" options={Object.fromEntries(completeMonths(today, saved).map((m) => [m, monthLabel(m)]))} value={saved} className={monthClass} />
        </Field>
      }
      note={
        <div className="flex flex-col gap-0.5 text-meta text-muted">
          <p>Hoje: {monthLabel(saved)}.</p>
          {invoice ? <p>Última fatura importada: vence em {monthLabel(invoice.slice(0, 7))}.</p> : null}
        </div>
      }
    >
      {children}
    </EditDialog>
  );
}

/** The notice of a page whose figures go past the complete records. */
export function CompleteNotice({ children, ...complete }: Completeness & { children?: React.ReactNode }) {
  return (
    <Notice kind="warning" action={<CompleteUntil {...complete}>Mudar</CompleteUntil>}>
      Registros completos só até {monthLabel(complete.until.slice(0, 7))}.{children}
    </Notice>
  );
}
