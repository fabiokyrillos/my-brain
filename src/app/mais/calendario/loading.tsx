import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";

export default function Loading() {
  return <PageLoading title="Calendário" back={<BackLink href="/mais">Conta e mais</BackLink>} page="o calendário" blocks={[4]} />;
}
