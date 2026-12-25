import { Notice } from "@/components/notice";
import { Unread } from "@/components/unread";
import { type Period, isPartial, monthOf, periodState } from "@/lib/finance";
import { type Completeness, CompleteMark } from "./complete-until";

type Known = Omit<Completeness, "until"> & { until: string | null; period: Period };

/** What to know of a period before its figures: it is still to come, or nobody could say until when the records are complete (`until`: null). */
export function PeriodNotice({ period, until, today }: Known) {
  if (periodState(period, today) === "ahead") {
    return <Notice kind="forecast">{monthOf(period) ? "Este mês" : "Este período"} ainda não chegou. Aqui está o que já foi lançado para ele, como as parcelas.</Notice>;
  }
  return until === null ? <Unread>Não consegui ler até que mês os registros estão completos, então nada aqui é comparado. Tente de novo.</Unread> : null;
}

/** The mark of a period that has begun and goes past the complete records, for its `PeriodPicker`. */
export const periodMark = ({ period, until, today, invoice }: Known) =>
  until !== null && periodState(period, today) !== "ahead" && isPartial(period.to, until) ? <CompleteMark until={until} today={today} invoice={invoice} /> : null;
