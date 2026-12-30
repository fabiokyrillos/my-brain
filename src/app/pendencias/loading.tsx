import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { RowsShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Pendências" back={<BackLink href="/">Hoje</BackLink>} page="as pendências">
      <RowsShape rows={3} />
      <RowsShape rows={3} />
    </PageLoading>
  );
}
