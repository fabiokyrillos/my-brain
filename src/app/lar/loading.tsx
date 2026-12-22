import { PageLoading } from "@/components/loading";
import { HouseTabs } from "../views";

export default function Loading() {
  return <PageLoading root title="Casa" page="a casa" tabs={<HouseTabs />} blocks={[3, 3, 4, 4]} columns />;
}
