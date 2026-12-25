import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";

export default function Loading() {
  return <PageLoading title="Lembretes" back={<BackLink href="/mais" className="lg:hidden">Conta e mais</BackLink>} page="os lembretes" blocks={[5]} />;
}
