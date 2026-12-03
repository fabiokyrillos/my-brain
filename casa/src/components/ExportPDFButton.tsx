import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDown, Loader2 } from "lucide-react";
import { useIncomes } from "@/hooks/useIncomes";
import { useExpenses } from "@/hooks/useExpenses";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

interface ExportPDFButtonProps {
  currentDate: Date;
}

export const ExportPDFButton = ({ currentDate }: ExportPDFButtonProps) => {
  const [loading, setLoading] = useState(false);

  const startDate = format(startOfMonth(currentDate), "yyyy-MM-dd");
  const endDate = format(endOfMonth(currentDate), "yyyy-MM-dd");

  const { data: incomesData } = useIncomes(startDate, endDate);
  const { data: expensesData } = useExpenses(startDate, endDate);

  const generatePDF = () => {
    setLoading(true);
    try {
      const incomes = incomesData?.data ?? [];
      const expenses = expensesData?.data ?? [];

      const totalIncome = incomes.reduce((s, i) => s + Number(i.amount), 0);
      const totalExpense = expenses.reduce((s, e) => s + Number(e.amount), 0);
      const balance = totalIncome - totalExpense;

      // Group expenses by category
      const expByCat = new Map<string, { total: number; items: typeof expenses }>();
      expenses.forEach((e) => {
        const cur = expByCat.get(e.category) || { total: 0, items: [] };
        cur.total += Number(e.amount);
        cur.items.push(e);
        expByCat.set(e.category, cur);
      });

      // Group incomes by category
      const incByCat = new Map<string, { total: number; items: typeof incomes }>();
      incomes.forEach((i) => {
        const cur = incByCat.get(i.category) || { total: 0, items: [] };
        cur.total += Number(i.amount);
        cur.items.push(i);
        incByCat.set(i.category, cur);
      });

      const monthLabel = format(currentDate, "MMMM 'de' yyyy", { locale: ptBR });
      const fmtBRL = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
      const esc = (s: unknown) =>
        String(s ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#039;");

      // Build HTML for PDF
      const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Relatório Financeiro - ${monthLabel}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1a1a2e; padding: 40px; font-size: 13px; }
    h1 { font-size: 22px; margin-bottom: 4px; color: #1a1a2e; }
    h2 { font-size: 16px; margin: 24px 0 12px; color: #1a1a2e; border-bottom: 2px solid #3b82f6; padding-bottom: 4px; }
    h3 { font-size: 14px; margin: 16px 0 8px; color: #444; }
    .subtitle { color: #666; font-size: 14px; margin-bottom: 24px; }
    .summary { display: flex; gap: 16px; margin-bottom: 24px; }
    .summary-card { flex: 1; padding: 16px; border-radius: 8px; text-align: center; }
    .summary-card.income { background: #dcfce7; }
    .summary-card.expense { background: #fef2f2; }
    .summary-card.balance { background: #eff6ff; }
    .summary-card .label { font-size: 11px; color: #666; text-transform: uppercase; letter-spacing: 0.5px; }
    .summary-card .value { font-size: 20px; font-weight: 700; margin-top: 4px; }
    .summary-card.income .value { color: #16a34a; }
    .summary-card.expense .value { color: #dc2626; }
    .summary-card.balance .value { color: ${balance >= 0 ? "#16a34a" : "#dc2626"}; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
    th { background: #f1f5f9; text-align: left; padding: 8px 12px; font-size: 11px; text-transform: uppercase; color: #64748b; letter-spacing: 0.5px; }
    td { padding: 8px 12px; border-bottom: 1px solid #e2e8f0; }
    tr:last-child td { border-bottom: none; }
    .text-right { text-align: right; }
    .cat-total { font-weight: 600; background: #f8fafc; }
    .footer { margin-top: 32px; text-align: center; color: #94a3b8; font-size: 11px; }
    @media print { body { padding: 20px; } }
  </style>
</head>
<body>
  <h1>Relatório Financeiro</h1>
  <p class="subtitle">${esc(monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1))}</p>

  <div class="summary">
    <div class="summary-card income">
      <div class="label">Receitas</div>
      <div class="value">${fmtBRL(totalIncome)}</div>
    </div>
    <div class="summary-card expense">
      <div class="label">Despesas</div>
      <div class="value">${fmtBRL(totalExpense)}</div>
    </div>
    <div class="summary-card balance">
      <div class="label">Saldo</div>
      <div class="value">${fmtBRL(balance)}</div>
    </div>
  </div>

  <h2>Receitas por Categoria</h2>
  ${Array.from(incByCat.entries())
    .sort(([, a], [, b]) => b.total - a.total)
    .map(
      ([cat, data]) => `
    <h3>${esc(cat)} — ${fmtBRL(data.total)}</h3>
    <table>
      <thead><tr><th>Descrição</th><th>Data</th><th class="text-right">Valor</th></tr></thead>
      <tbody>
        ${data.items
          .sort((a, b) => Number(b.amount) - Number(a.amount))
          .map(
            (i) => `<tr><td>${esc(i.description)}</td><td>${format(new Date(i.date), "dd/MM/yyyy")}</td><td class="text-right">${fmtBRL(Number(i.amount))}</td></tr>`
          )
          .join("")}
      </tbody>
    </table>`
    )
    .join("")}

  <h2>Despesas por Categoria</h2>
  ${Array.from(expByCat.entries())
    .sort(([, a], [, b]) => b.total - a.total)
    .map(
      ([cat, data]) => `
    <h3>${esc(cat)} — ${fmtBRL(data.total)}</h3>
    <table>
      <thead><tr><th>Descrição</th><th>Data</th><th>Origem</th><th class="text-right">Valor</th></tr></thead>
      <tbody>
        ${data.items
          .sort((a, b) => Number(b.amount) - Number(a.amount))
          .map(
            (e) => `<tr><td>${esc(e.description)}</td><td>${format(new Date(e.date), "dd/MM/yyyy")}</td><td>${esc(e.origin)}</td><td class="text-right">${fmtBRL(Number(e.amount))}</td></tr>`
          )
          .join("")}
      </tbody>
    </table>`
    )
    .join("")}

  <div class="footer">
    Gerado em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")} • Faca Control
  </div>
</body>
</html>`;

      // Open print dialog
      const printWindow = window.open("", "_blank");
      if (!printWindow) {
        toast.error("Permita pop-ups para exportar o relatório");
        return;
      }
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 300);

      toast.success("Relatório gerado! Use 'Salvar como PDF' na caixa de impressão.");
    } catch (err) {
      console.error(err);
      toast.error("Erro ao gerar relatório");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button variant="outline" size="sm" onClick={generatePDF} disabled={loading} className="gap-2">
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
      Exportar PDF
    </Button>
  );
};
