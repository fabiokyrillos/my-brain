import { PageLoading } from "@/components/loading";
import { MoneyTabs, ToSummary } from "../views";
import { IMPORT, LAUNCH, MoneyWays } from "./money-ways";

/** A tab of Finanças, or its `inner` page, on its way: the head, the tabs and the two actions are already in their places. */
export const MoneyLoading = ({ page, inner, children }: { page: string; inner?: string; children: React.ReactNode }) => (
  <PageLoading root={!inner} title={inner ?? "Finanças"} back={inner ? <ToSummary /> : null} page={page} tabs={inner ? null : <MoneyTabs />} act={LAUNCH} more={[IMPORT]} ways={<MoneyWays />}>
    {children}
  </PageLoading>
);
