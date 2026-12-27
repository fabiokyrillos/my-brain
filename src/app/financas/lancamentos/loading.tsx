import { DaysShape, ListTopShape, TableShape } from "@/components/shapes";
import { MoneyLoading } from "../money-loading";

export default function Loading() {
  return (
    <MoneyLoading loose page="lançamentos">
      <TableShape rows={14} top />
      <div className="-mt-3 flex flex-col gap-3 desk:hidden">
        <ListTopShape />
        <DaysShape rows={6} />
      </div>
    </MoneyLoading>
  );
}
