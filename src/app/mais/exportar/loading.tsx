import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { RowsShape, TextShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Exportar meus dados" back={<BackLink href="/mais">Conta e mais</BackLink>} page="a página">
      <TextShape />
      <RowsShape rows={5} />
      <RowsShape rows={2} />
    </PageLoading>
  );
}
