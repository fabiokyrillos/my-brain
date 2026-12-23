import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";

export default function Loading() {
  return <PageLoading title="Novidades" back={<BackLink href="/mais" className="lg:hidden">Conta e mais</BackLink>} page="as novidades" blocks={[3, 3]} />;
}
