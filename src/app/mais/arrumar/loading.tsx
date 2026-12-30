import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { RowsShape, TextShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Para arrumar" back={<BackLink origin href="/financas">Finanças</BackLink>} page="o que arrumar">
      <TextShape />
      <RowsShape rows={3} />
      <RowsShape rows={2} />
      <RowsShape rows={2} />
    </PageLoading>
  );
}
