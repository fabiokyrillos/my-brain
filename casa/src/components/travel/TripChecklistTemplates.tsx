import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { FileDown, ClipboardList, Trash2, Plane } from "lucide-react";
import { TripChecklistTemplate } from "@/hooks/travel/useTripChecklist";
import { toast } from "sonner";

export const DEFAULT_TEMPLATE_ITEMS = [
  { title: "Passaporte válido", category: "Documentos" },
  { title: "Visto (se necessário)", category: "Documentos" },
  { title: "Seguro viagem", category: "Documentos" },
  { title: "Cópia digital dos documentos", category: "Documentos" },
  { title: "Vacinas em dia", category: "Saúde" },
  { title: "Medicamentos pessoais", category: "Saúde" },
  { title: "Kit de primeiros socorros", category: "Saúde" },
  { title: "Cartão de crédito internacional", category: "Financeiro" },
  { title: "Moeda local / câmbio", category: "Financeiro" },
  { title: "Roupas adequadas ao clima", category: "Bagagem" },
  { title: "Carregador / adaptador de tomada", category: "Bagagem" },
  { title: "Itens de higiene pessoal", category: "Bagagem" },
  { title: "Confirmação de hotel", category: "Reservas" },
  { title: "Passagens aéreas", category: "Reservas" },
  { title: "Transfer / transporte", category: "Reservas" },
];

export const MIAMI_ORLANDO_TEMPLATE = [
  // Documentos
  { title: "Passaporte válido (6 meses)", category: "Documentos" },
  { title: "Visto americano (B1/B2)", category: "Documentos" },
  { title: "Seguro viagem internacional", category: "Documentos" },
  { title: "Cópia digital dos documentos (Google Drive)", category: "Documentos" },
  { title: "Carteira de vacinação (febre amarela)", category: "Documentos" },
  { title: "Carteira de motorista internacional", category: "Documentos" },
  { title: "Confirmação de reserva do hotel", category: "Documentos" },
  { title: "Voucher do carro alugado", category: "Documentos" },
  // Apps
  { title: "Baixar My Disney Experience", category: "Apps" },
  { title: "Baixar Universal Orlando", category: "Apps" },
  { title: "Baixar Google Maps offline (Orlando + Miami)", category: "Apps" },
  { title: "Baixar app do cruzeiro (se aplicável)", category: "Apps" },
  { title: "Baixar Uber / Lyft", category: "Apps" },
  { title: "Configurar Apple/Google Wallet com cartões", category: "Apps" },
  // Conectividade
  { title: "Chip internacional ou eSIM (T-Mobile / Airalo)", category: "Conectividade" },
  { title: "Testar chip antes de embarcar", category: "Conectividade" },
  { title: "Desativar roaming do chip BR", category: "Conectividade" },
  // Financeiro
  { title: "Cartão de crédito internacional (sem IOF se possível)", category: "Financeiro" },
  { title: "Dólares em espécie (notas pequenas)", category: "Financeiro" },
  { title: "Avisar banco sobre viagem internacional", category: "Financeiro" },
  { title: "Cartão de débito internacional (Wise / C6)", category: "Financeiro" },
  // Cruzeiro
  { title: "Reserva do cruzeiro confirmada", category: "Cruzeiro" },
  { title: "Check-in online do cruzeiro", category: "Cruzeiro" },
  { title: "Imprimir luggage tags", category: "Cruzeiro" },
  { title: "Roupa formal para noite de gala", category: "Cruzeiro" },
  { title: "Protetor solar reef safe", category: "Cruzeiro" },
  { title: "Extensão / régua (sem surge protector)", category: "Cruzeiro" },
  { title: "Ímãs para porta da cabine", category: "Cruzeiro" },
  // Disney
  { title: "Ingressos Disney comprados", category: "Disney" },
  { title: "Lightning Lane / Genie+ reservado", category: "Disney" },
  { title: "Reservas de restaurantes (ADR)", category: "Disney" },
  { title: "Planejar roteiro por parque/dia", category: "Disney" },
  { title: "Capa de chuva descartável", category: "Disney" },
  { title: "Garrafinha de água reutilizável", category: "Disney" },
  // Outlets
  { title: "Lista de compras com preços de referência", category: "Outlets" },
  { title: "Pesquisar cupons de desconto (VIP Coupon Book)", category: "Outlets" },
  { title: "Levar sacola reutilizável", category: "Outlets" },
  { title: "Verificar limites de isenção da alfândega", category: "Outlets" },
  // Mala
  { title: "Roupas leves e confortáveis", category: "Mala" },
  { title: "Tênis confortável para caminhada", category: "Mala" },
  { title: "Roupa de banho / biquíni", category: "Mala" },
  { title: "Casaco leve (ar condicionado)", category: "Mala" },
  { title: "Adaptador de tomada (tipo A/B)", category: "Mala" },
  { title: "Carregador de celular / cabo extra", category: "Mala" },
  { title: "Power bank carregado", category: "Mala" },
  { title: "Necessaire com itens de higiene", category: "Mala" },
  { title: "Remédios pessoais + dipirona / dorflex", category: "Mala" },
  { title: "Óculos de sol + protetor solar", category: "Mala" },
  { title: "Mochila pequena para os parques", category: "Mala" },
  // Compras
  { title: "Lista de pedidos de amigos/família", category: "Compras" },
  { title: "Verificar espaço/peso na mala para volta", category: "Compras" },
  { title: "Pesquisar preços no Brasil para comparação", category: "Compras" },
  // Semana Antes
  { title: "Fazer check-in online do voo", category: "Semana Antes" },
  { title: "Confirmar transfer aeroporto", category: "Semana Antes" },
  { title: "Verificar previsão do tempo", category: "Semana Antes" },
  { title: "Pesar malas (limite 23kg)", category: "Semana Antes" },
  { title: "Separar documentos na bolsa de mão", category: "Semana Antes" },
  { title: "Deixar cópia da chave com alguém", category: "Semana Antes" },
  { title: "Suspender entregas / assinaturas", category: "Semana Antes" },
];

interface OtherTripChecklist {
  visit_id: string;
  destination_name: string;
  start_date: string;
  items_count: number;
}

interface TripChecklistTemplatesProps {
  templates: TripChecklistTemplate[];
  otherTrips: OtherTripChecklist[];
  onApplyDefault: () => void;
  onApplyMiamiOrlando: () => void;
  onApplyTemplate: (items: { title: string; category: string }[]) => void;
  onImportFromTrip: (visitId: string) => void;
  onDeleteTemplate: (id: string) => void;
}

const TripChecklistTemplates = ({
  templates,
  otherTrips,
  onApplyDefault,
  onApplyMiamiOrlando,
  onApplyTemplate,
  onImportFromTrip,
  onDeleteTemplate,
}: TripChecklistTemplatesProps) => {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <FileDown className="h-3.5 w-3.5 mr-1" /> Templates
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Templates de Checklist</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* Default templates */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">Templates padrão</p>
            <div className="space-y-2">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => { onApplyDefault(); setOpen(false); }}
              >
                <ClipboardList className="h-4 w-4 mr-2" />
                Viagem Internacional ({DEFAULT_TEMPLATE_ITEMS.length} itens)
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => { onApplyMiamiOrlando(); setOpen(false); }}
              >
                <Plane className="h-4 w-4 mr-2" />
                Miami & Orlando ({MIAMI_ORLANDO_TEMPLATE.length} itens)
              </Button>
            </div>
          </div>

          {/* Saved templates */}
          {templates.length > 0 && (
            <>
              <Separator />
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">Templates salvos</p>
                <div className="space-y-2">
                  {templates.map((t) => {
                    const parsed = typeof t.items === "string" ? JSON.parse(t.items) : t.items;
                    return (
                      <div key={t.id} className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          className="flex-1 justify-start"
                          onClick={() => { onApplyTemplate(parsed); setOpen(false); }}
                        >
                          <ClipboardList className="h-4 w-4 mr-2" />
                          {t.name} ({parsed.length} itens)
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onDeleteTemplate(t.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Import from other trips */}
          {otherTrips.length > 0 && (
            <>
              <Separator />
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">Importar de outra viagem</p>
                <div className="space-y-2">
                  {otherTrips.map((trip) => (
                    <Button
                      key={trip.visit_id}
                      variant="outline"
                      className="w-full justify-start"
                      onClick={() => { onImportFromTrip(trip.visit_id); setOpen(false); }}
                    >
                      <Plane className="h-4 w-4 mr-2" />
                      {trip.destination_name} ({trip.start_date}) — {trip.items_count} itens
                    </Button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TripChecklistTemplates;
