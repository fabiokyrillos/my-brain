import { PageLoading } from "@/components/loading";
import { UsHead } from "../heads";

export default function Loading() {
  return <PageLoading head={<UsHead />} page="nós" blocks={[2, 4]} columns />;
}
