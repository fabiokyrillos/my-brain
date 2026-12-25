import { PageLoading } from "@/components/loading";
import { MoneyTabs } from "../views";

export default function Loading() {
  return <PageLoading root title="Finanças" page="finanças" tabs={<MoneyTabs />} blocks={[0, 4, 3, 4]} columns full={-1} />;
}
