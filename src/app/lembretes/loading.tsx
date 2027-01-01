import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { RowsShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Lembretes" back={<BackLink phone href="/mais">Conta</BackLink>} page="os lembretes">
      <div className="flex max-w-3xl flex-col gap-5">
        <RowsShape small rows={3} lead="disc" />
        <RowsShape small rows={3} lead="disc" />
      </div>
    </PageLoading>
  );
}
