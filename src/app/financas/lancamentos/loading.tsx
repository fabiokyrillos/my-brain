import { DaysShape, FiguresShape, LineShape, ListTopShape, RowsShape } from "@/components/shapes";
import { MoneyLoading } from "../money-loading";

export default function Loading() {
  return (
    <MoneyLoading loose page="lançamentos">
      <div className="contents phone:hidden">
        <LineShape look="search" />
        <FiguresShape figures={2} beside />
        <LineShape look="segments" />
        <RowsShape rows={6} amount />
      </div>
      <div className="-mt-3 flex flex-col gap-3 desk:hidden">
        <ListTopShape />
        <DaysShape rows={6} />
      </div>
    </MoneyLoading>
  );
}
