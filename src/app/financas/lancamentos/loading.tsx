import { FiguresShape, LineShape, RowsShape } from "@/components/shapes";
import { MoneyLoading } from "../money-loading";

export default function Loading() {
  return (
    <MoneyLoading page="lançamentos">
      <LineShape look="search" />
      <FiguresShape figures={2} beside />
      <LineShape look="segments" />
      <RowsShape rows={6} amount />
    </MoneyLoading>
  );
}
