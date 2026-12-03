import { useState, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2, History, ChevronDown, BarChart3, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { format, parseISO, differenceInDays } from "date-fns";
import { motion, AnimatePresence, useMotionValue, useTransform, PanInfo } from "framer-motion";

interface TaskRecord {
  id: string;
  completed_date: string;
  completed_by: string;
  notes: string | null;
  organization_id: string;
}

interface TaskWithStatus {
  id: string;
  title: string;
  frequency_days: number;
  next_due_date: string;
  status: "overdue" | "pending" | "ok";
  daysUntilDue: number;
}

interface OrganizationTaskCardProps {
  task: TaskWithStatus;
  records: TaskRecord[];
  onComplete: (taskId: string) => void;
  onEdit: (task: { id: string; title: string; frequency_days: number }) => void;
  onDelete: (taskId: string) => void;
  justCompleted?: boolean;
}

export const OrganizationTaskCard = ({
  task,
  records,
  onComplete,
  onEdit,
  onDelete,
  justCompleted,
}: OrganizationTaskCardProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const x = useMotionValue(0);
  const completeOpacity = useTransform(x, [0, 80], [0, 1]);
  const editOpacity = useTransform(x, [-80, 0], [1, 0]);
  const containerRef = useRef<HTMLDivElement>(null);

  const statusConfig = getStatusConfig(task.status, task.daysUntilDue);

  const handleCompleteAnimation = () => {
    setIsCompleting(true);
    setTimeout(() => {
      onComplete(task.id);
      setIsCompleting(false);
    }, 600);
  };

  const handlePanEnd = (_: any, info: PanInfo) => {
    if (info.offset.x > 100) {
      handleCompleteAnimation();
    } else if (info.offset.x < -100) {
      onEdit({ id: task.id, title: task.title, frequency_days: task.frequency_days });
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      {/* Swipe backgrounds */}
      <div className="absolute inset-0 rounded-lg flex items-center overflow-hidden pointer-events-none">
        <motion.div
          style={{ opacity: completeOpacity }}
          className="absolute left-0 inset-y-0 w-1/2 bg-income/20 flex items-center pl-6 rounded-l-lg"
        >
          <Check className="h-6 w-6 text-income" />
        </motion.div>
        <motion.div
          style={{ opacity: editOpacity }}
          className="absolute right-0 inset-y-0 w-1/2 bg-primary/20 flex items-center justify-end pr-6 rounded-r-lg"
        >
          <Pencil className="h-5 w-5 text-primary" />
        </motion.div>
      </div>

      <motion.div
        style={{ x }}
        drag="x"
        dragConstraints={{ left: -120, right: 120 }}
        dragElastic={0.3}
        onDragEnd={handlePanEnd}
        className="relative z-10"
      >
        <Card
          className={cn(
            "border-border transition-all overflow-hidden",
            task.status === "overdue" && "border-l-[3px] border-l-destructive",
            justCompleted && "animate-[pulse_0.5s_ease-out]"
          )}
        >
          <CardContent className="p-0">
            <div className="flex items-center gap-3 p-3 md:p-4">
              {/* Circular complete button */}
              <button
                onClick={handleCompleteAnimation}
                disabled={isCompleting}
                className={cn(
                  "relative flex-shrink-0 h-11 w-11 md:h-12 md:w-12 rounded-full border-2 flex items-center justify-center transition-all duration-300",
                  "hover:scale-110 active:scale-95",
                  task.status === "overdue"
                    ? "border-destructive/60 hover:border-destructive hover:bg-destructive/10"
                    : task.status === "pending"
                    ? "border-amber-500/60 hover:border-amber-500 hover:bg-amber-500/10"
                    : "border-income/60 hover:border-income hover:bg-income/10"
                )}
              >
                <AnimatePresence mode="wait">
                  {isCompleting ? (
                    <motion.div
                      key="completing"
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className={cn(
                        "absolute inset-0 rounded-full flex items-center justify-center",
                        task.status === "overdue"
                          ? "bg-destructive/20"
                          : task.status === "pending"
                          ? "bg-amber-500/20"
                          : "bg-income/20"
                      )}
                    >
                      <motion.svg
                        viewBox="0 0 24 24"
                        className={cn(
                          "h-6 w-6",
                          task.status === "overdue"
                            ? "text-destructive"
                            : task.status === "pending"
                            ? "text-amber-500"
                            : "text-income"
                        )}
                      >
                        <motion.path
                          d="M5 13l4 4L19 7"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2.5}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.4, ease: "easeOut" }}
                        />
                      </motion.svg>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="idle"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex flex-col items-center leading-none"
                    >
                      <Check
                        className={cn(
                          "h-5 w-5 opacity-40 transition-opacity group-hover:opacity-100",
                          task.status === "overdue"
                            ? "text-destructive"
                            : task.status === "pending"
                            ? "text-amber-500"
                            : "text-income"
                        )}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </button>

              {/* Center: title + info */}
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-base md:text-lg leading-tight truncate">
                  {task.title}
                </h3>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span className="text-xs text-muted-foreground">
                    A cada {task.frequency_days}d
                  </span>
                  <span className="text-xs text-muted-foreground">•</span>
                  <span className="text-xs text-muted-foreground">
                    Próxima: {format(parseISO(task.next_due_date), "dd/MM/yy")}
                  </span>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${task.id}-${task.daysUntilDue}`}
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.8, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    >
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs px-1.5 py-0 font-semibold",
                          statusConfig.className
                        )}
                      >
                        {statusConfig.label}
                      </Badge>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>

              {/* Right: actions */}
              <div className="flex items-center gap-0.5 flex-shrink-0">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                  onClick={() =>
                    onEdit({
                      id: task.id,
                      title: task.title,
                      frequency_days: task.frequency_days,
                    })
                  }
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                {records.length > 0 && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                    onClick={() => setIsExpanded(!isExpanded)}
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <History className="h-4 w-4" />
                    )}
                  </Button>
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-destructive/70 hover:text-destructive hover:bg-destructive/10"
                  onClick={() => onDelete(task.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {/* Expandable History */}
            <AnimatePresence>
              {isExpanded && records.length > 0 && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-0 border-t border-border/50">
                    <div className="pt-3 space-y-3">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1.5">
                          <History className="h-3 w-3" />
                          Histórico ({records.length})
                        </p>
                        <div className="space-y-1.5">
                          {records.slice(0, 8).map((record, idx) => {
                            const prevRecord = records[idx + 1];
                            const daysTaken = prevRecord
                              ? differenceInDays(
                                  parseISO(record.completed_date),
                                  parseISO(prevRecord.completed_date)
                                )
                              : null;
                            return (
                              <div
                                key={record.id}
                                className="text-xs flex items-center gap-2"
                              >
                                <span className="text-muted-foreground w-16 flex-shrink-0">
                                  {format(parseISO(record.completed_date), "dd/MM/yy")}
                                </span>
                                <span className="font-medium w-14 flex-shrink-0">
                                  {record.completed_by}
                                </span>
                                {daysTaken !== null && (
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      "text-xs px-1 py-0",
                                      daysTaken <= task.frequency_days
                                        ? "border-income/40 text-income bg-income/10"
                                        : "border-destructive/40 text-destructive bg-destructive/10"
                                    )}
                                  >
                                    {daysTaken}d
                                  </Badge>
                                )}
                                {record.notes && (
                                  <span className="text-muted-foreground truncate">
                                    {record.notes}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                          {records.length > 8 && (
                            <p className="text-xs text-muted-foreground">
                              +{records.length - 8} anteriores
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Performance */}
                      {records.length >= 2 &&
                        (() => {
                          const byPerson = records.reduce(
                            (acc, record, idx) => {
                              const prevRecord = records[idx + 1];
                              if (!prevRecord) return acc;
                              const daysTaken = differenceInDays(
                                parseISO(record.completed_date),
                                parseISO(prevRecord.completed_date)
                              );
                              if (!acc[record.completed_by])
                                acc[record.completed_by] = { total: 0, count: 0 };
                              acc[record.completed_by].total += daysTaken;
                              acc[record.completed_by].count += 1;
                              return acc;
                            },
                            {} as Record<string, { total: number; count: number }>
                          );

                          const stats = Object.entries(byPerson).map(
                            ([person, data]) => ({
                              person,
                              avgDays: data.total / data.count,
                              count: data.count,
                            })
                          );

                          return stats.length > 0 ? (
                            <div className="pt-2 border-t border-border/30">
                              <p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1.5">
                                <BarChart3 className="h-3 w-3" /> Desempenho
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                {stats.map((stat) => (
                                  <div
                                    key={stat.person}
                                    className="flex items-center justify-between p-2 rounded-md bg-secondary/40 text-xs"
                                  >
                                    <div>
                                      <span className="font-medium">{stat.person}</span>
                                      <span className="text-muted-foreground ml-1">
                                        ({stat.count}x)
                                      </span>
                                    </div>
                                    <span
                                      className={cn(
                                        "font-semibold",
                                        stat.avgDays <= task.frequency_days
                                          ? "text-income"
                                          : "text-destructive"
                                      )}
                                    >
                                      ~{stat.avgDays.toFixed(0)}d
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : null;
                        })()}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
};

function getStatusConfig(status: string, daysUntilDue: number) {
  if (status === "overdue")
    return {
      label: `${Math.abs(daysUntilDue)}d atrasada`,
      className: "border-destructive/40 text-destructive bg-destructive/10",
    };
  if (status === "pending")
    return {
      label: daysUntilDue === 0 ? "Hoje" : `Em ${daysUntilDue}d`,
      className: "border-amber-500/40 text-amber-500 bg-amber-500/10",
    };
  return {
    label: `Em ${daysUntilDue}d`,
    className: "border-primary/40 text-primary bg-primary/10",
  };
}
