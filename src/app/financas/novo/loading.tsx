import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { FormShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Novo lançamento" back={<BackLink href="/financas">Finanças</BackLink>} page="o novo lançamento">
      <FormShape fields={6} />
    </PageLoading>
  );
}
