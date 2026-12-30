import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { RowsShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Lembretes" back={<BackLink phone href="/mais">Conta</BackLink>} page="os lembretes">
      <RowsShape rows={3} lead="disc" />
      <RowsShape rows={3} lead="disc" />
    </PageLoading>
  );
}
