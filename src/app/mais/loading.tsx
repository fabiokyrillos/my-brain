import { PageLoading } from "@/components/loading";
import { RowsShape } from "@/components/shapes";
import { AccountHead } from "../heads";

export default function Loading() {
  return (
    <PageLoading head={<AccountHead />} page="a conta">
      <RowsShape rows={3} head={false} />
      <RowsShape rows={7} />
    </PageLoading>
  );
}
