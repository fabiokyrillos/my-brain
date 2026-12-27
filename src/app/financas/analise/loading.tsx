import { Columns } from "@/components/columns";
import { ChartShape, LineShape, PanelShape, RowsShape } from "@/components/shapes";
import { MoneyLoading } from "../money-loading";

export default function Loading() {
  return (
    <MoneyLoading page="análise">
      <LineShape look="years" />
      <Columns wide="right" left={<PanelShape />} right={<ChartShape />} />
      <RowsShape rows={5} amount bars />
    </MoneyLoading>
  );
}
