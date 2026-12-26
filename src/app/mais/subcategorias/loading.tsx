import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { RowsShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Subcategorias" back={<BackLink href="/mais">Conta e mais</BackLink>} page="as subcategorias">
      <RowsShape rows={6} />
      <RowsShape rows={4} />
    </PageLoading>
  );
}
