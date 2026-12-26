import { ChartShape, FiguresShape, FormShape } from "@/components/shapes";
import { MoneyLoading } from "../money-loading";

export default function Loading() {
  return (
    <MoneyLoading page="análise">
      <FormShape fields={1} />
      <FiguresShape />
      <ChartShape />
    </MoneyLoading>
  );
}
