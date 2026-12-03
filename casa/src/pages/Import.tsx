import ImportCSV from "@/components/ImportCSV";

const Import = () => {
  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl md:text-3xl font-bold mb-2">Importar Dados</h1>
          <p className="text-muted-foreground">
            Importe suas receitas e despesas dos arquivos CSV
          </p>
        </div>
        <ImportCSV />
      </div>
    </div>
  );
};

export default Import;
