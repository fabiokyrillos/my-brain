import { PageLoading } from "@/components/loading";
import { MoneyTabs } from "../views";
import { IMPORT, LAUNCH, MoneyWays } from "./money-ways";

/** A tab of Finanças on its way: the head, the tabs and the two actions are already in their places. */
export const MoneyLoading = ({ page, children }: { page: string; children: React.ReactNode }) => (
  <PageLoading root title="Finanças" page={page} tabs={<MoneyTabs />} act={LAUNCH} more={[IMPORT]} ways={<MoneyWays />}>
    {children}
  </PageLoading>
);
