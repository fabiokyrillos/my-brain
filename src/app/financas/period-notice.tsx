import { Notice } from "@/components/notice";
import { type Period, isPartial, monthOf, periodState } from "@/lib/finance";
import { type Completeness, CompleteNotice } from "./complete-until";

/** What to know of a period before its figures: it is still to come, or goes past the complete records. */
export function PeriodNotice({ period, ...complete }: Completeness & { period: Period }) {
  if (periodState(period, complete.today) === "ahead") {
    return <Notice kind="warning">{monthOf(period) ? "Este mês" : "Este período"} ainda não chegou. Aqui está o que já foi lançado para ele, como as parcelas.</Notice>;
  }
  return isPartial(period.to, complete.until) ? <CompleteNotice {...complete} /> : null;
}
