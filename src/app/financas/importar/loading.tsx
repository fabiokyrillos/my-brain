import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { FormShape, RowsShape, TextShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Importar fatura" back={<BackLink href="/financas">Finanças</BackLink>} page="as faturas">
      <TextShape />
      <FormShape fields={1} />
      <RowsShape rows={5} />
    </PageLoading>
  );
}
