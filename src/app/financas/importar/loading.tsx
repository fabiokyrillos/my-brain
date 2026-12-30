import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { DropShape, RowsShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Importar fatura" back={<BackLink origin href="/financas">Finanças</BackLink>} page="as faturas">
      <DropShape />
      <RowsShape rows={5} amount />
    </PageLoading>
  );
}
