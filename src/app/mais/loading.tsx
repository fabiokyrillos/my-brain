import { PageLoading } from "@/components/loading";
import { AccountHead } from "../heads";

export default function Loading() {
  return <PageLoading head={<AccountHead />} page="a conta" blocks={[3, 3]} />;
}
