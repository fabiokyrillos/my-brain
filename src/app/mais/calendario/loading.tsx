import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { RowsShape, TextShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Calendário" back={<BackLink href="/mais">Conta e mais</BackLink>} page="o calendário">
      <TextShape lines={3} />
      <RowsShape rows={5} />
    </PageLoading>
  );
}
