import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";

export default function Loading() {
  return <PageLoading title="Novo lançamento" back={<BackLink href="/financas">Finanças</BackLink>} page="o novo lançamento" blocks={[0, 4]} />;
}
