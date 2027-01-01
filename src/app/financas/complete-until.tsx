"use client";

import { Badge } from "@/components/badge";
import { Row } from "@/components/block";
import { EditDialog } from "@/components/edit-dialog";
import { Field, Select } from "@/components/fields";
import { Icon } from "@/components/icons";
import { completeMonths, monthLabel, monthShort } from "@/lib/finance";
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
function CompleteUntil({ until, today, invoice, look, children }: Completeness & { look: "mark" | "line"; children: React.ReactNode }) {
  const saved = until.slice(0, 7);
  return (
    <EditDialog
      look={look}
      name={look === "mark" ? `Registros completos até ${monthLabel(saved)}. Mudar até que mês.` : undefined}
      title="Registros completos"
      action={save}
      about={<p>Até que mês tudo o que vocês gastaram e receberam já está lançado? Depois desse mês, os números vêm com o aviso e não entram nas comparações.</p>}
      fields={
        <Field label="Completos até o fim de">
          <Select name="month" options={Object.fromEntries(completeMonths(today, saved).map((m) => [m, monthLabel(m)]))} value={saved} />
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

/** The line that says it, and opens the same choice. */
export const CompleteRow = (complete: Completeness) => (
  <Row
    leads
    lead={<Icon name="calendar" />}
    title={
      <CompleteUntil look="line" {...complete}>
        Registros completos
      </CompleteUntil>
    }
    meta={`até ${monthLabel(complete.until.slice(0, 7))}`}
  />
);

/** Beside the period of a page whose figures go past the complete records: a quiet mark, which opens the same choice. */
export const CompleteMark = (complete: Completeness) => (
  <CompleteUntil look="mark" {...complete}>
    <Badge look="line">
      {/* In the bar of a computer it says less as its room ends (desk-bar.tsx), and in the head of a sheet with large text. */}
      <span className="group-data-tight/bar:hidden group-data-least/bar:hidden @max-[16rem]/mark:hidden">Registros completos até {monthLabel(complete.until.slice(0, 7))}</span>
      <span className="hidden group-data-tight/bar:inline group-data-least/bar:hidden! @max-[16rem]/mark:inline">Até {monthShort(complete.until.slice(0, 7))}. {complete.until.slice(0, 4)}</span>
      <Icon name="flag" size={14} className="hidden group-data-least/bar:block" />
      <Icon name="pencil" size={14} className="group-data-least/bar:hidden" />
    </Badge>
  </CompleteUntil>
);
