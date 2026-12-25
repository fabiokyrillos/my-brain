import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";

export default function Loading() {
  return <PageLoading title="Para arrumar" back={<BackLink href="/mais">Conta e mais</BackLink>} page="o que arrumar" blocks={[3, 3, 3, 3]} columns />;
}
