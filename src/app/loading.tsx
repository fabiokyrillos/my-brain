import { PageLoading } from "@/components/loading";

export default function Loading() {
  return <PageLoading root title="Hoje" page="hoje" blocks={[5, 2]} columns />;
}
