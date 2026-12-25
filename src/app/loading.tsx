import { PageLoading } from "@/components/loading";
import { TodayHead } from "./heads";

export default function Loading() {
  return <PageLoading head={<TodayHead />} page="hoje" blocks={[5, 2]} columns />;
}
