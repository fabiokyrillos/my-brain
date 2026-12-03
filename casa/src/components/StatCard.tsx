import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string;
  className?: string;
  valueClassName?: string;
}

const StatCard = ({ title, value, className, valueClassName }: StatCardProps) => {
  return (
    <Card className={cn("p-4 border-border", className)}>
      <p className="text-sm text-muted-foreground mb-1">{title}</p>
      <p className={cn("text-2xl font-bold", valueClassName)}>{value}</p>
    </Card>
  );
};

export default StatCard;
