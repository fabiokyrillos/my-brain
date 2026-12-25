import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";

export default function Loading() {
  return <PageLoading title="Importar fatura" back={<BackLink href="/financas">Finanças</BackLink>} page="as faturas" blocks={[1, 3]} />;
}
