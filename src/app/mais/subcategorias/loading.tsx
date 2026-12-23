import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";

export default function Loading() {
  return <PageLoading title="Subcategorias" back={<BackLink href="/mais">Conta e mais</BackLink>} page="as subcategorias" blocks={[6, 6]} columns />;
}
