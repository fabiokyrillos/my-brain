import { Columns, Mixed } from "@/components/columns";
import { ChartShape, LineShape, PanelShape, RowsShape } from "@/components/shapes";
import { MoneyLoading } from "../money-loading";

export default function Loading() {
  return (
    <MoneyLoading page="análise">
      <LineShape look="years" />
      <Mixed>
        <Columns wide="right" among left={<PanelShape />} right={<ChartShape />} />
        <RowsShape rows={5} amount bars />
      </Mixed>
    </MoneyLoading>
  );
}
