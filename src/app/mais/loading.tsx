import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { RowsShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Conta" back={<BackLink href="/">Hoje</BackLink>} page="a conta">
      <RowsShape rows={1} lead="disc" head={false} />
      <RowsShape rows={3} head={false} />
    </PageLoading>
  );
}
