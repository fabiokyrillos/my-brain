import { PageLoading } from "@/components/loading";
import { MoneyTabs } from "../../views";

export default function Loading() {
  return <PageLoading root title="Finanças" page="o que já está comprometido" tabs={<MoneyTabs />} blocks={[0, 5, 5]} />;
}
