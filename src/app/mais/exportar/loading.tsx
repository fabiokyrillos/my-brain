import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";

export default function Loading() {
  return <PageLoading title="Exportar meus dados" back={<BackLink href="/mais">Conta e mais</BackLink>} page="a página" blocks={[5, 2]} columns />;
}
