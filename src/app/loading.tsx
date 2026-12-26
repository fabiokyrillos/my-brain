import { PageLoading } from "@/components/loading";
import { PapersShape, RowsShape, TextShape } from "@/components/shapes";
import { TodayHead } from "./heads";

export default function Loading() {
  return (
    <PageLoading head={<TodayHead />} page="hoje">
      <TextShape lines={1} />
      <RowsShape rows={6} lead="disc" control />
      <PapersShape papers={2} />
    </PageLoading>
  );
}
