import { PageLoading } from "@/components/loading";
import { UsTabs } from "../views";

export default function Loading() {
  return <PageLoading root title="Nós" page="nós" tabs={<UsTabs />} blocks={[2, 4]} columns />;
}
