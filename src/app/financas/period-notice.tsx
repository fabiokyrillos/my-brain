import { Notice } from "@/components/notice";
import { Unread } from "@/components/unread";
import { type Period, isPartial, monthOf, periodState } from "@/lib/finance";
import { type Completeness, CompleteNotice } from "./complete-until";

/** What to know of a period before its figures: it is still to come, or goes past the complete records, or nobody could say whether it does (`until`: null). */
export function PeriodNotice({ period, until, ...complete }: Omit<Completeness, "until"> & { until: string | null; period: Period }) {
  if (periodState(period, complete.today) === "ahead") {
    return <Notice kind="warning">{monthOf(period) ? "Este mês" : "Este período"} ainda não chegou. Aqui está o que já foi lançado para ele, como as parcelas.</Notice>;
  }
  if (until === null) return <Unread>Não consegui ler até que mês os registros estão completos, então nada aqui é comparado. Tente de novo.</Unread>;
  return isPartial(period.to, until) ? <CompleteNotice until={until} {...complete} /> : null;
}
