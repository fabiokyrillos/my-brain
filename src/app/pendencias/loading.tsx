import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { RowsShape, TextShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Pendências" back={<BackLink href="/">Hoje</BackLink>} page="as pendências">
      <TextShape lines={3} />
      <RowsShape rows={2} />
      <RowsShape rows={2} />
    </PageLoading>
  );
}
