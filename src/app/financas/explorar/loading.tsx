import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";

export default function Loading() {
  return <PageLoading title="Explorar" back={<BackLink href="/financas">Finanças</BackLink>} page="lançamentos" blocks={[0, 5, 5]} columns full={2} />;
}
