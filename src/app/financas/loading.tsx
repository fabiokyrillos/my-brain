import { PageLoading } from "@/components/loading";
import { MoneyTabs } from "../views";

export default function Loading() {
  return <PageLoading title="Finanças" page="finanças" tabs={<MoneyTabs />} blocks={[0, 4, 5]} columns full={2} />;
}
