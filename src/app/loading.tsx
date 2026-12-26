import { PageLoading } from "@/components/loading";
import { PapersShape, RowsShape } from "@/components/shapes";
import { TodayHead } from "./heads";

export default function Loading() {
  return (
    <PageLoading head={<TodayHead />} page="hoje">
      <RowsShape rows={6} lead="disc" control />
      <PapersShape papers={2} />
    </PageLoading>
  );
}
