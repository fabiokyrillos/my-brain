import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { RowsShape } from "@/components/shapes";
import { WORK } from "@/lib/work";

export default function Loading() {
  return (
    <PageLoading title="Empresas" back={<BackLink href={WORK}>Trabalho</BackLink>} page="as empresas">
      <RowsShape rows={2} on="card" />
      <RowsShape rows={2} on="card" />
    </PageLoading>
  );
}
