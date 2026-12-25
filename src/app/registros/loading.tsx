import { PageLoading } from "@/components/loading";
import { EntriesHead } from "../heads";

export default function Loading() {
  return <PageLoading head={<EntriesHead />} page="os registros" blocks={[1, 6]} />;
}
