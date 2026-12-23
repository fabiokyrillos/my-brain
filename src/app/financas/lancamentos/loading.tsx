import { PageLoading } from "@/components/loading";
import { MoneyTabs } from "../../views";

export default function Loading() {
  return <PageLoading root title="Finanças" page="lançamentos" tabs={<MoneyTabs />} blocks={[0, 6]} />;
}
