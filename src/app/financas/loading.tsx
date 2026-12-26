import { FiguresShape, LineShape, PanelShape, RowsShape } from "@/components/shapes";
import { MoneyLoading } from "./money-loading";

export default function Loading() {
  return (
    <MoneyLoading page="finanças">
      <LineShape look="month" />
      <PanelShape />
      <FiguresShape figures={2} beside />
      <RowsShape rows={3} amount bars control />
    </MoneyLoading>
  );
}
