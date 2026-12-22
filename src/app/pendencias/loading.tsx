import { BackLink } from "@/components/back-link";
import { PageLoading } from "@/components/loading";

export default function Loading() {
  return <PageLoading title="Pendências" back={<BackLink href="/">Hoje</BackLink>} page="as pendências" blocks={[3, 2]} />;
}
