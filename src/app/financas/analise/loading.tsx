import { PageLoading } from "@/components/loading";
import { MoneyTabs } from "../../views";

export default function Loading() {
  return <PageLoading root title="Finanças" page="análise" tabs={<MoneyTabs />} blocks={[0, 4, 5]} columns />;
}
