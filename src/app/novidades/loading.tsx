import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { ReleasesShape, TextShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Novidades" back={<BackLink phone href="/mais">Conta e mais</BackLink>} page="as novidades">
      <TextShape lines={1} />
      <ReleasesShape />
    </PageLoading>
  );
}
