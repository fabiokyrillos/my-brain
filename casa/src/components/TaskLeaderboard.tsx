import { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Trophy, Medal, Flame, Crown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Legend,
} from "recharts";
import {
  subMonths, startOfMonth, endOfMonth, format, parseISO, isAfter, isBefore,
} from "date-fns";
import { ptBR } from "date-fns/locale";

interface OrgRecord {
  id: string;
  completed_by: string;
  completed_date: string;
  organization_id: string;
}

interface OrgTask {
  id: string;
  title: string;
  next_due_date: string;
}

interface Props {
  records: OrgRecord[];
  tasks: OrgTask[];
}

const PEOPLE_COLORS: Record<string, string> = {
  "Camila": "hsl(280, 65%, 60%)",
  "Fábio": "hsl(200, 80%, 55%)",
  "Casal": "hsl(150, 60%, 50%)",
};

const TaskLeaderboard = ({ records, tasks }: Props) => {
  // Monthly chart data — last 6 months
  const monthlyData = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = subMonths(new Date(), 5 - i);
      return { start: startOfMonth(d), end: endOfMonth(d), label: format(d, "MMM", { locale: ptBR }) };
    });

    const people = new Set(records.map((r) => r.completed_by));

    return months.map(({ start, end, label }) => {
      const monthRecords = records.filter((r) => {
        const d = parseISO(r.completed_date);
        return !isBefore(d, start) && !isAfter(d, end);
      });

      const entry: any = { month: label };
      people.forEach((p) => {
        entry[p] = monthRecords.filter((r) => r.completed_by === p).length;
      });
      return entry;
    });
  }, [records]);

  const people = useMemo(() => {
    const map = new Map<string, number>();
    records.forEach((r) => map.set(r.completed_by, (map.get(r.completed_by) || 0) + 1));
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [records]);

  // Smart alerts — tasks not done for a long time
  const alerts = useMemo(() => {
    const today = new Date();
    return tasks
      .map((task) => {
        const lastRecord = records
          .filter((r) => r.organization_id === task.id)
          .sort((a, b) => b.completed_date.localeCompare(a.completed_date))[0];

        if (!lastRecord) return null;

        const daysSince = Math.floor(
          (today.getTime() - parseISO(lastRecord.completed_date).getTime()) / (1000 * 60 * 60 * 24)
        );

        if (daysSince >= 14) {
          return { task: task.title, days: daysSince, by: lastRecord.completed_by };
        }
        return null;
      })
      .filter(Boolean) as { task: string; days: number; by: string }[];
  }, [tasks, records]);

  const peopleKeys = useMemo(() => {
    const keys = new Set<string>();
    records.forEach((r) => keys.add(r.completed_by));
    return Array.from(keys);
  }, [records]);

  if (records.length === 0) return null;

  return (
    <div className="space-y-4">
      {/* Leaderboard */}
      <Card className="border-border">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-4">
            <Trophy className="h-4 w-4 text-yellow-500" />
            <h3 className="font-medium text-sm">Placar Geral</h3>
          </div>
          <div className="space-y-3">
            {people.map((person, index) => {
              const Icon = index === 0 ? Crown : index === 1 ? Medal : Flame;
              const iconColor = index === 0 ? "text-yellow-500" : index === 1 ? "text-slate-400" : "text-orange-400";
              const barWidth = people[0].count > 0 ? (person.count / people[0].count) * 100 : 0;
              return (
                <div key={person.name} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Icon className={cn("h-4 w-4", iconColor)} />
                      <span className="text-sm font-medium">{person.name}</span>
                    </div>
                    <span className="text-sm font-bold">{person.count}</span>
                  </div>
                  <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${barWidth}%`,
                        backgroundColor: PEOPLE_COLORS[person.name] || "hsl(var(--primary))",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Monthly evolution chart */}
      <Card className="border-border">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-4">
            <Flame className="h-4 w-4 text-orange-500" />
            <h3 className="font-medium text-sm">Evolução Mensal</h3>
          </div>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ left: 0, right: 0, top: 0, bottom: 0 }}>
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis hide />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  formatter={(value: number, name: string) => [`${value} tarefas`, name]}
                />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: "12px" }} />
                {peopleKeys.map((person) => (
                  <Bar
                    key={person}
                    dataKey={person}
                    fill={PEOPLE_COLORS[person] || "hsl(var(--primary))"}
                    radius={[4, 4, 0, 0]}
                    barSize={20}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Smart alerts */}
      {alerts.length > 0 && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <Flame className="h-4 w-4 text-amber-500" />
              <h3 className="font-medium text-sm text-amber-600 dark:text-amber-400">Lembretes Inteligentes</h3>
            </div>
            <div className="space-y-2">
              {alerts.slice(0, 5).map((alert, i) => (
                <p key={i} className="text-xs text-muted-foreground">
                  💡 <span className="font-medium text-foreground">{alert.task}</span> não é feito há{" "}
                  <span className="font-bold text-amber-600 dark:text-amber-400">{alert.days} dias</span>
                  <span className="text-muted-foreground"> (último: {alert.by})</span>
                </p>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default TaskLeaderboard;
