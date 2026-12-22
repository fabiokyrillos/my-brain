import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";

export default function Loading() {
  return <PageLoading title="Análise" back={<BackLink href="/financas">Finanças</BackLink>} page="análise" blocks={[0, 4, 5]} columns />;
}
