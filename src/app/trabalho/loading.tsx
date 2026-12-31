import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { FiguresShape, LineShape, RowsShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Trabalho" back={<BackLink phone href="/mais">Conta</BackLink>} page="o trabalho">
      <FiguresShape figures={2} beside />
      <LineShape look="search" />
      <LineShape look="segments" />
      <RowsShape rows={3} lead="disc" />
    </PageLoading>
  );
}
