import { FiguresShape, LineShape, RowsShape } from "@/components/shapes";
import { MoneyLoading } from "./money-loading";

export default function Loading() {
  return (
    <MoneyLoading page="finanças">
      <LineShape look="month" />
      <FiguresShape figures={2} under />
      <RowsShape rows={3} amount on="card" />
    </MoneyLoading>
  );
}
