import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { RowsShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Lembretes" back={<BackLink href="/mais" className="lg:hidden">Conta e mais</BackLink>} page="os lembretes">
      <RowsShape rows={8} lead="disc" />
    </PageLoading>
  );
}
