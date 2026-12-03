import { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight, Copy, Pencil, TrendingUp, TrendingDown, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useIncomes } from "@/hooks/useIncomes";
import { useExpenses } from "@/hooks/useExpenses";
import { startOfMonth, endOfMonth, addMonths, format as formatDate } from "date-fns";
import { ptBR } from "date-fns/locale";
import { TransactionDialog } from "@/components/TransactionDialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type FilterType = "all" | "income" | "expense";

interface Transaction {
  id: string;
  description: string;
  category: string;
  amount: number;
  type: "income" | "expense";
  date: string;
  created_by_name?: string | null;
}

const ITEMS_PER_PAGE = 30;

const Transactions = () => {
  const [filter, setFilter] = useState<FilterType>("all");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [addType, setAddType] = useState<"income" | "expense">("income");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const startDate = formatDate(startOfMonth(currentDate), "yyyy-MM-dd");
  const endDate = formatDate(endOfMonth(currentDate), "yyyy-MM-dd");

  const { data: incomesData } = useIncomes(startDate, endDate);
  const { data: expensesData } = useExpenses(startDate, endDate);
  const incomes = incomesData?.data ?? [];
  const expenses = expensesData?.data ?? [];

  const handlePrevMonth = () => { setCurrentDate(addMonths(currentDate, -1)); setCurrentPage(0); };
  const handleNextMonth = () => { setCurrentDate(addMonths(currentDate, 1)); setCurrentPage(0); };

  const { summary, transactions } = useMemo(() => {
    const totalIncome = incomes.reduce((sum, inc) => sum + Number(inc.amount), 0);
    const totalExpense = expenses.reduce((sum, exp) => sum + Number(exp.amount), 0);

    const transactions: Transaction[] = [
      ...incomes.map((inc) => ({
        id: inc.id,
        description: inc.description,
        category: inc.category,
        amount: Number(inc.amount),
        type: "income" as const,
        date: inc.date,
        created_by_name: inc.created_by_name,
      })),
      ...expenses.map((exp) => ({
        id: exp.id,
        description: exp.description,
        category: exp.category,
        amount: Number(exp.amount),
        type: "expense" as const,
        date: exp.date,
        created_by_name: exp.created_by_name,
      })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return {
      summary: { income: totalIncome, expense: totalExpense, balance: totalIncome - totalExpense },
      transactions,
    };
  }, [incomes, expenses]);

  const allCategories = useMemo(() => {
    const cats = new Set(transactions.map(t => t.category));
    return Array.from(cats).sort();
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    let result = transactions;
    if (filter !== "all") result = result.filter((t) => t.type === filter);
    if (categoryFilter !== "all") result = result.filter((t) => t.category === categoryFilter);
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (t) =>
          t.description.toLowerCase().includes(term) ||
          t.category.toLowerCase().includes(term)
      );
    }
    return result;
  }, [transactions, filter, categoryFilter, searchTerm]);

  const totalPages = Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE);
  const paginatedTransactions = filteredTransactions.slice(
    currentPage * ITEMS_PER_PAGE,
    (currentPage + 1) * ITEMS_PER_PAGE
  );

  // Group paginated transactions by date
  const groupedTransactions = paginatedTransactions.reduce((acc, transaction) => {
    const date = new Date(transaction.date);
    const dayName = date.toLocaleDateString("pt-BR", { weekday: "long" });
    const day = date.getDate();
    const key = `${dayName}, ${day}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(transaction);
    return acc;
  }, {} as Record<string, Transaction[]>);

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-7xl mx-auto space-y-4 md:space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 md:gap-4">
          <h1 className="text-xl md:text-3xl font-bold">Transações</h1>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1 sm:flex-initial gap-2"
                onClick={() => { setAddType("income"); setAddDialogOpen(true); }}>
                <TrendingUp className="h-4 w-4" />
                <span className="hidden sm:inline">Receita</span>
              </Button>
              <Button variant="outline" size="sm" className="flex-1 sm:flex-initial gap-2"
                onClick={() => { setAddType("expense"); setAddDialogOpen(true); }}>
                <TrendingDown className="h-4 w-4" />
                <span className="hidden sm:inline">Despesa</span>
              </Button>
            </div>
            <div className="flex items-center gap-2 justify-center">
              <Button variant="ghost" size="icon" onClick={handlePrevMonth}>
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <span className="text-base md:text-lg font-medium min-w-[140px] md:min-w-[180px] text-center capitalize">
                {formatDate(currentDate, "MMMM yyyy", { locale: ptBR })}
              </span>
              <Button variant="ghost" size="icon" onClick={handleNextMonth}>
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </div>

        <TransactionDialog trigger={<div />} type={addType} open={addDialogOpen} onOpenChange={setAddDialogOpen} />

        {/* Summary */}
        <Card className="p-4 border-border">
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Receitas</p>
              <p className="text-xl font-bold text-income">
                R$ {summary.income.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Despesas</p>
              <p className="text-xl font-bold text-expense">
                R$ {summary.expense.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Saldo</p>
              <p className="text-xl font-bold text-income">
                R$ {summary.balance.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </Card>

        {/* Search + Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por descrição ou categoria..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(0); }}
              className="pl-9 pr-9"
            />
            {searchTerm && (
              <button
                onClick={() => { setSearchTerm(""); setCurrentPage(0); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant={filter === "all" ? "default" : "outline"} onClick={() => { setFilter("all"); setCurrentPage(0); }}
              className={cn(filter !== "all" && "border-border")} size="sm">Todas</Button>
            <Button variant={filter === "income" ? "default" : "outline"} onClick={() => { setFilter("income"); setCurrentPage(0); }}
              className={cn(filter !== "income" && "border-border")} size="sm">Receitas</Button>
            <Button variant={filter === "expense" ? "default" : "outline"} onClick={() => { setFilter("expense"); setCurrentPage(0); }}
              className={cn(filter !== "expense" && "border-border")} size="sm">Despesas</Button>
            <Select value={categoryFilter} onValueChange={(v) => { setCategoryFilter(v); setCurrentPage(0); }}>
              <SelectTrigger className="w-[180px] h-9">
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas categorias</SelectItem>
                {allCategories.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Results count */}
        <p className="text-sm text-muted-foreground">
          {filteredTransactions.length} transação(ões) encontrada(s)
          {searchTerm && ` para "${searchTerm}"`}
        </p>

        {/* Transactions List */}
        <div className="space-y-6">
          {Object.entries(groupedTransactions).map(([date, dayTransactions]) => (
            <div key={date}>
              <h3 className="text-sm font-medium text-muted-foreground mb-3 capitalize">{date}</h3>
              <Card className="divide-y divide-border border-border">
                {dayTransactions.map((transaction) => (
                  <div key={transaction.id} className="p-4 flex items-center justify-between hover:bg-secondary/50 transition-colors group">
                    <div className="flex items-center gap-4">
                      <div className={cn("w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold",
                        transaction.type === "income" ? "bg-success/20 text-success" : "bg-destructive/20 text-destructive")}>
                        {transaction.description.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium">{transaction.description}</p>
                        <p className="text-sm text-muted-foreground">
                          {transaction.category}
                          {transaction.created_by_name && (
                            <span className="ml-1.5 text-xs text-muted-foreground/70">· {transaction.created_by_name}</span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={cn("text-lg font-semibold", transaction.type === "income" ? "text-income" : "text-expense")}>
                        {transaction.type === "expense" ? "-" : "+"}R${" "}
                        {Math.abs(transaction.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </span>
                      <TransactionDialog
                        trigger={<Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"><Copy className="h-4 w-4" /></Button>}
                        type={transaction.type}
                        transaction={{ ...transaction, id: undefined }}
                      />
                      <TransactionDialog
                        trigger={<Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"><Pencil className="h-4 w-4" /></Button>}
                        type={transaction.type}
                        transaction={transaction}
                      />
                    </div>
                  </div>
                ))}
              </Card>
            </div>
          ))}

          {filteredTransactions.length === 0 && (
            <p className="text-center text-muted-foreground py-12">Nenhuma transação encontrada.</p>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-4">
            <Button variant="outline" size="sm" disabled={currentPage === 0}
              onClick={() => setCurrentPage(currentPage - 1)}>
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </Button>
            <span className="text-sm text-muted-foreground px-3">
              {currentPage + 1} de {totalPages}
            </span>
            <Button variant="outline" size="sm" disabled={currentPage >= totalPages - 1}
              onClick={() => setCurrentPage(currentPage + 1)}>
              Próximo
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Transactions;
