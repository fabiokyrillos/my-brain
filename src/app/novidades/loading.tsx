import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";
import { ReleasesShape, TextShape } from "@/components/shapes";

export default function Loading() {
  return (
    <PageLoading title="Novidades" back={<BackLink href="/mais" className="lg:hidden">Conta e mais</BackLink>} page="as novidades">
      <TextShape lines={1} />
      <ReleasesShape />
    </PageLoading>
  );
}
