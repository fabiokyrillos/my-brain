import { PageLoading } from "@/components/loading";
import { MoneyTabs, ToSummary } from "../views";
import { IMPORT, LAUNCH } from "./money-ways";
import { ToolRows } from "./tools";

/** A tab of Finanças, or its `inner` page, on its way: the head, the tabs and the actions are already in their places. */
export const MoneyLoading = ({ page, inner, loose = false, children }: { page: string; inner?: string; loose?: boolean; children: React.ReactNode }) => (
  <PageLoading root={!inner} title={inner ?? "Finanças"} back={inner ? <ToSummary /> : null} page={page} tabs={inner ? null : <MoneyTabs loose={loose} />} act={LAUNCH} more={[inner ? IMPORT : { label: "Ferramentas", panel: <ToolRows /> }]}>
    {children}
  </PageLoading>
);
