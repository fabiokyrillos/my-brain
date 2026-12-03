import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Upload, FileCheck2, ListChecks, Download, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

type DateFormatPreference = 'DD/MM' | 'MM/DD';

type PreviewRow = {
  row: number;
  rawDate: string;
  resolvedDate: string;
  ambiguous: boolean;
  rawAmount: string;
  resolvedAmount: number;
};

type Analysis = {
  success: boolean;
  detectedType: 'income' | 'expense' | 'unknown';
  totalRows: number;
  validRows: number;
  invalidRows: number;
  ambiguousRows: number;
  dateFormat: DateFormatPreference;
  issues: { row: number; errors: string[]; sample?: string[] }[];
  preview: PreviewRow[];
};

const TEMPLATES = {
  expense: {
    ptBR: {
      filename: 'template-despesas-ptbr.csv',
      content: `Data,Descrição,Categoria,Origem,Valor,Tipo\n15/01/2024,Supermercado,Alimentação,Cartão,"1.234,56",Despesa\n20/01/2024,Conta de luz,Moradia,Débito,"250,00",Despesa`,
    },
    enUS: {
      filename: 'template-expenses-enus.csv',
      content: `Data,Valor,Categoria,Origem,Tipo,Descricao\n01/15/2024,1234.56,Alimentação,Cartão,Despesa,Supermercado\n01/20/2024,250.00,Moradia,Débito,Despesa,Conta de luz`,
    },
  },
  income: {
    ptBR: {
      filename: 'template-receitas-ptbr.csv',
      content: `Data,Conta,Fornecedor,Descrição,Categoria,Valor\n15/01/2024,Banco,Empresa XYZ,Salário Janeiro,Salário,"5.000,00"\n20/01/2024,Banco,Cliente ABC,Freelance,Renda Extra,"1.500,00"`,
    },
    enUS: {
      filename: 'template-incomes-enus.csv',
      content: `Data,Conta,Fornecedor,Descricao,Categoria,Valor\n01/15/2024,Banco,Empresa XYZ,Salário Janeiro,Salário,5000.00\n01/20/2024,Banco,Cliente ABC,Freelance,Renda Extra,1500.00`,
    },
  },
};

function downloadTemplate(content: string, filename: string) {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const ImportCSV = () => {
  const { toast } = useToast();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [csvText, setCsvText] = useState<string>("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [dateFormat, setDateFormat] = useState<DateFormatPreference>('DD/MM');
  const [ambiguousConfirmed, setAmbiguousConfirmed] = useState(false);
  const [allowDuplicates, setAllowDuplicates] = useState(false);


  const handleFileChange = (f: File | null) => {
    setFile(f);
    setAnalysis(null);
    setAmbiguousConfirmed(false);
    setCsvText("");
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ""));
    reader.onerror = () => toast({ title: 'Erro ao ler arquivo', variant: 'destructive' });
    reader.readAsText(f);
  };

  const handleDateFormatChange = (value: DateFormatPreference) => {
    setDateFormat(value);
    setAnalysis(null);
    setAmbiguousConfirmed(false);
  };

  const handleAnalyze = async () => {
    if (!csvText) {
      toast({ title: 'Selecione um arquivo CSV primeiro', variant: 'destructive' });
      return;
    }
    try {
      setIsAnalyzing(true);
      setAmbiguousConfirmed(false);
      const { data, error } = await supabase.functions.invoke('analyze-csv', { body: { csv: csvText, dateFormat } });
      if (error) throw error;
      const raw = data as Partial<Analysis>;
      // Defaults guard against a stale (not-yet-redeployed) analyze-csv function
      // that doesn't return these newer fields yet.
      const result: Analysis = {
        success: raw.success ?? false,
        detectedType: raw.detectedType ?? 'unknown',
        totalRows: raw.totalRows ?? 0,
        validRows: raw.validRows ?? 0,
        invalidRows: raw.invalidRows ?? 0,
        ambiguousRows: raw.ambiguousRows ?? 0,
        dateFormat: raw.dateFormat ?? dateFormat,
        issues: raw.issues ?? [],
        preview: raw.preview ?? [],
      };
      setAnalysis(result);
      if (result.ambiguousRows > 0) {
        toast({ title: 'Análise concluída', description: `${result.ambiguousRows} data(s) ambígua(s) encontrada(s) — confira a prévia antes de importar.` });
      } else if (result.invalidRows > 0) {
        toast({ title: 'Análise concluída', description: `${result.validRows} válidas, ${result.invalidRows} com problemas.` });
      } else {
        toast({ title: 'Análise concluída', description: 'Todas as linhas parecem válidas.' });
      }
    } catch (err) {
      console.error('Analyze error:', err);
      toast({ title: 'Erro na análise', variant: 'destructive', description: err instanceof Error ? err.message : 'Falha ao analisar CSV' });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleImport = async () => {
    if (!csvText) return;
    try {
      setIsImporting(true);
      const detected = analysis?.detectedType;
      if (detected !== 'income' && detected !== 'expense') {
        toast({ title: 'Tipo de CSV não reconhecido', variant: 'destructive', description: 'Verifique o cabeçalho do arquivo.' });
        return;
      }
      const body: { clearBeforeImport: boolean; dateFormat: DateFormatPreference; allowDuplicates: boolean; expenseCSV?: string; incomeCSV?: string } = { clearBeforeImport: false, dateFormat, allowDuplicates };
      if (detected === 'expense') body.expenseCSV = csvText; else body.incomeCSV = csvText;
      const { data, error } = await supabase.functions.invoke('import-csv', { body });
      if (error) throw error;
      const dupTotal = (data.duplicates?.incomes ?? 0) + (data.duplicates?.expenses ?? 0);
      toast({
        title: 'Importação concluída',
        description: `${data.imported.incomes} receitas e ${data.imported.expenses} despesas importadas.${dupTotal > 0 ? ` ${dupTotal} duplicada(s) ignorada(s).` : ''}`
      });

    } catch (err) {
      console.error('Import error:', err);
      toast({ title: 'Erro na importação', variant: 'destructive', description: err instanceof Error ? err.message : 'Falha ao importar' });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Card className="p-6 md:p-8 border-border">
      <div className="flex flex-col items-center text-center gap-6">
        <Upload className="h-12 w-12 text-primary" />
        <div>
          <h3 className="text-xl font-semibold mb-2">Upload e Análise de CSV</h3>
          <p className="text-muted-foreground max-w-prose mb-4">
            Envie um arquivo CSV para analisarmos se todas as linhas podem ser importadas. 
            O sistema detectará automaticamente se é receita ou despesa baseado no cabeçalho.
          </p>
        </div>

        {/* Templates Download */}
        <div className="w-full max-w-4xl grid md:grid-cols-2 gap-4">
          {/* Expense templates */}
          <div className="p-4 bg-secondary/30 rounded-lg text-left space-y-3">
            <h4 className="font-medium text-destructive flex items-center gap-2">
              <FileCheck2 className="h-4 w-4" />
              Formato de Despesas
            </h4>
            <div className="text-xs font-mono bg-card p-3 rounded border border-border overflow-x-auto">
              <div className="text-muted-foreground mb-1">Colunas aceitas:</div>
              <div className="whitespace-nowrap">Data, Descrição, Categoria, Origem, Valor, Tipo</div>
              <div className="text-muted-foreground mt-2 mb-1">Formatos de data: DD/MM/AAAA, MM/DD/AAAA ou AAAA-MM-DD. Datas ambíguas (ex.: 05/07) usam o formato selecionado abaixo.</div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => downloadTemplate(TEMPLATES.expense.ptBR.content, TEMPLATES.expense.ptBR.filename)}
              >
                <Download className="h-3.5 w-3.5" /> PT-BR
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => downloadTemplate(TEMPLATES.expense.enUS.content, TEMPLATES.expense.enUS.filename)}
              >
                <Download className="h-3.5 w-3.5" /> US-EN
              </Button>
            </div>
          </div>

          {/* Income templates */}
          <div className="p-4 bg-secondary/30 rounded-lg text-left space-y-3">
            <h4 className="font-medium text-success flex items-center gap-2">
              <FileCheck2 className="h-4 w-4" />
              Formato de Receitas
            </h4>
            <div className="text-xs font-mono bg-card p-3 rounded border border-border overflow-x-auto">
              <div className="text-muted-foreground mb-1">Colunas aceitas:</div>
              <div className="whitespace-nowrap">Data, Conta, Fornecedor, Descrição, Categoria, Valor</div>
              <div className="text-muted-foreground mt-2 mb-1">Formatos de data: DD/MM/AAAA, MM/DD/AAAA ou AAAA-MM-DD. Datas ambíguas (ex.: 05/07) usam o formato selecionado abaixo.</div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => downloadTemplate(TEMPLATES.income.ptBR.content, TEMPLATES.income.ptBR.filename)}
              >
                <Download className="h-3.5 w-3.5" /> PT-BR
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => downloadTemplate(TEMPLATES.income.enUS.content, TEMPLATES.income.enUS.filename)}
              >
                <Download className="h-3.5 w-3.5" /> US-EN
              </Button>
            </div>
          </div>
        </div>

        <div className="w-full max-w-2xl space-y-4">
          <div className="p-4 bg-secondary/30 rounded-lg text-left space-y-2">
            <Label className="text-sm font-medium">Como suas datas ambíguas devem ser lidas?</Label>
            <p className="text-xs text-muted-foreground">
              Para datas como "05/07" (sem indício claro de dia ou mês), escolha o formato do seu arquivo.
            </p>
            <RadioGroup
              value={dateFormat}
              onValueChange={(v) => handleDateFormatChange(v as DateFormatPreference)}
              className="flex gap-6 pt-1"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="DD/MM" id="date-format-brl" />
                <Label htmlFor="date-format-brl" className="font-normal cursor-pointer">DD/MM/AAAA (Brasil)</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="MM/DD" id="date-format-us" />
                <Label htmlFor="date-format-us" className="font-normal cursor-pointer">MM/DD/AAAA (EUA)</Label>
              </div>
            </RadioGroup>
          </div>

          <div className="flex w-full items-center gap-3">
            <Input
              type="file"
              accept=".csv"
              onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
              className="flex-1"
            />
            <Button onClick={handleAnalyze} disabled={!csvText || isAnalyzing} className="gap-2">
              <ListChecks className="h-4 w-4" /> {isAnalyzing ? 'Analisando...' : 'Analisar'}
            </Button>
          </div>

          {analysis && (
            <div className="flex items-center justify-center gap-3 p-3 rounded-lg border border-border bg-secondary/20">
              <div className="text-sm">
                <span className="text-muted-foreground">Tipo detectado: </span>
                <span className={cn(
                  "font-semibold",
                  analysis.detectedType === 'income' && "text-success",
                  analysis.detectedType === 'expense' && "text-destructive",
                  analysis.detectedType === 'unknown' && "text-muted-foreground"
                )}>
                  {analysis.detectedType === 'income' && '✓ Receitas'}
                  {analysis.detectedType === 'expense' && '✓ Despesas'}
                  {analysis.detectedType === 'unknown' && '⚠ Desconhecido'}
                </span>
              </div>
            </div>
          )}

          {analysis && analysis.preview.length > 0 && (
            <div className="rounded-md border p-4 space-y-2 text-left">
              <div className="font-medium text-sm">Prévia das datas interpretadas</div>
              <div className="max-h-56 overflow-y-auto space-y-1">
                {analysis.preview.map((p) => (
                  <div
                    key={p.row}
                    className={cn(
                      "flex items-center justify-between text-xs font-mono p-1.5 rounded",
                      p.ambiguous && "bg-amber-500/10"
                    )}
                  >
                    <span className="text-muted-foreground">Linha {p.row}: {p.rawDate}</span>
                    <span>→</span>
                    <span className={cn("font-medium", p.ambiguous && "text-amber-600 dark:text-amber-400")}>
                      {p.resolvedDate}
                    </span>
                    {p.ambiguous && <AlertTriangle className="h-3 w-3 text-amber-500 shrink-0" />}
                  </div>
                ))}
              </div>
            </div>
          )}

          {analysis && analysis.ambiguousRows > 0 && (
            <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-4 space-y-3 text-left">
              <div className="flex items-start gap-2 text-sm">
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                <p>
                  <strong>{analysis.ambiguousRows}</strong> data(s) podem ser lidas como DD/MM ou MM/DD.
                  Foram interpretadas como <strong>{analysis.dateFormat}</strong> (veja a prévia acima).
                  Confirme antes de importar.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="confirm-ambiguous"
                  checked={ambiguousConfirmed}
                  onCheckedChange={(v) => setAmbiguousConfirmed(v === true)}
                />
                <Label htmlFor="confirm-ambiguous" className="text-sm font-normal cursor-pointer">
                  Confirmo que as datas ambíguas devem ser lidas como {analysis.dateFormat}
                </Label>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2 p-3 rounded-md border border-border bg-secondary/20 text-left">
            <Checkbox
              id="allow-duplicates"
              checked={allowDuplicates}
              onCheckedChange={(v) => setAllowDuplicates(v === true)}
              className="mt-0.5"
            />
            <div className="space-y-0.5">
              <Label htmlFor="allow-duplicates" className="text-sm font-normal cursor-pointer">
                Permitir importar duplicadas
              </Label>
              <p className="text-xs text-muted-foreground">
                Por padrão, transações já existentes (mesma data, valor e descrição) são ignoradas para evitar reimportações acidentais.
              </p>
            </div>
          </div>

          <Button
            variant="secondary"
            onClick={handleImport}
            disabled={!analysis || analysis.validRows === 0 || isImporting || (analysis.ambiguousRows > 0 && !ambiguousConfirmed)}
            className="w-full gap-2"
          >
            <FileCheck2 className="h-4 w-4" /> {isImporting ? 'Importando...' : 'Importar válidas'}
          </Button>

        </div>

        {analysis && (
          <div className="w-full max-w-3xl text-left">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
              <div className="rounded-md border p-3"><div className="text-sm text-muted-foreground">Tipo</div><div className="font-medium">{analysis.detectedType}</div></div>
              <div className="rounded-md border p-3"><div className="text-sm text-muted-foreground">Total</div><div className="font-medium">{analysis.totalRows}</div></div>
              <div className="rounded-md border p-3"><div className="text-sm text-muted-foreground">Válidas</div><div className="font-medium text-green-600">{analysis.validRows}</div></div>
              <div className="rounded-md border p-3"><div className="text-sm text-muted-foreground">Com problemas</div><div className="font-medium text-red-600">{analysis.invalidRows}</div></div>
            </div>

            {analysis.issues.length > 0 && (
              <div className="rounded-md border p-4 space-y-3">
                <div className="font-medium">Principais problemas (até 200 linhas)</div>
                <ul className="list-disc pl-6 space-y-2 text-sm">
                  {analysis.issues.slice(0, 20).map((it, idx) => (
                    <li key={idx}>
                      Linha {it.row}: {it.errors.join('; ')}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
};

export default ImportCSV;
