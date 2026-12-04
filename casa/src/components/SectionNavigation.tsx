import { Home, ShoppingCart, Calendar, Sparkles, Receipt, TrendingUp, TrendingDown, Repeat, BarChart3, Upload, ArrowLeft, LayoutDashboard, LayoutGrid, Globe, Plane, Map, MapPin, ShoppingBag, Trophy, CalendarHeart, UtensilsCrossed, StickyNote, Copy, GitCompare, Lightbulb, Clock, Star, Plus, Brain } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { brainHref } from "@/lib/brainLink";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

type Section = "casa" | "financeiro" | "viagens" | "experiencias";

interface SectionNavigationProps {
  section: Section;
}

const casaLinks = [
  { to: "/casa/dashboard", icon: LayoutGrid, label: "Dashboard" },
  { to: "/casa/lista-compras", icon: ShoppingCart, label: "Compras" },
  { to: "/casa/organizacao", icon: Calendar, label: "Organização" },
  { to: "/casa/cardapio", icon: UtensilsCrossed, label: "Cardápio" },
  { to: "/casa/datas-importantes", icon: CalendarHeart, label: "Datas" },
  { to: "/casa/mural-historico", icon: StickyNote, label: "Mural" },
  { to: "/casa/retrospectiva", icon: Sparkles, label: "Retrospectiva" },
];

const financeiroLinks = [
  { to: "/financeiro/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/financeiro/transacoes", icon: Receipt, label: "Transações" },
  { to: "/financeiro/recebimentos", icon: TrendingUp, label: "Recebimentos" },
  { to: "/financeiro/despesas", icon: TrendingDown, label: "Despesas" },
  { to: "/financeiro/custos-recorrentes", icon: Repeat, label: "Recorrentes" },
  { to: "/financeiro/resumo", icon: BarChart3, label: "Resumo" },
  { to: "/financeiro/importar", icon: Upload, label: "Importar" },
  { to: "/financeiro/duplicatas", icon: Copy, label: "Duplicatas" },
  { to: "/financeiro/comparativo", icon: GitCompare, label: "Comparativo" },
];

const viagensLinks = [
  { to: "/viagens/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/viagens/destinos", icon: MapPin, label: "Destinos" },
  { to: "/viagens/dicas", icon: Lightbulb, label: "Dicas" },
  { to: "/viagens/timeline", icon: Clock, label: "Timeline" },
  { to: "/viagens/mapa", icon: Map, label: "Mapa" },
  { to: "/viagens/compras", icon: ShoppingBag, label: "Compras" },
  { to: "/viagens/conquistas", icon: Trophy, label: "Conquistas" },
];

const experienciasLinks = [
  { to: "/experiencias/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/experiencias/locais", icon: MapPin, label: "Locais" },
  { to: "/experiencias/mapa", icon: Map, label: "Mapa" },
  { to: "/experiencias/conquistas", icon: Trophy, label: "Conquistas" },
];

const SectionNavigation = ({ section }: SectionNavigationProps) => {
  const location = useLocation();
  const backToBrain = brainHref();
  const links = section === "casa" ? casaLinks : section === "viagens" ? viagensLinks : section === "experiencias" ? experienciasLinks : financeiroLinks;

  return (
    <TooltipProvider delayDuration={200}>
      <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border z-50 md:border-t-0 md:border-r md:w-20 md:top-0 md:bottom-0 md:left-0 safe-area-bottom">
        <div className="flex md:flex-col overflow-x-auto md:overflow-y-auto md:h-full scrollbar-hide md:justify-start md:pt-4 md:gap-2">
          {/* Back to Home */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                to="/"
                className="flex flex-col md:flex-row items-center justify-center p-3 md:p-4 gap-1 md:gap-1 transition-colors min-w-[68px] md:min-w-0 flex-shrink-0 text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-5 w-5 md:h-6 md:w-6" />
                <span className="text-[11px] leading-tight md:hidden">Início</span>
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right" className="hidden md:block">
              Início
            </TooltipContent>
          </Tooltip>

          {/* Back to My Brain: another application on this origin, so a plain anchor. */}
          {backToBrain ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <a
                  href={backToBrain}
                  className="flex flex-col md:flex-row items-center justify-center p-3 md:p-4 gap-1 md:gap-1 transition-colors min-w-[68px] md:min-w-0 flex-shrink-0 text-muted-foreground hover:text-foreground"
                >
                  <Brain className="h-5 w-5 md:h-6 md:w-6" />
                  <span className="text-[11px] leading-tight md:hidden">My Brain</span>
                </a>
              </TooltipTrigger>
              <TooltipContent side="right" className="hidden md:block">
                My Brain
              </TooltipContent>
            </Tooltip>
          ) : null}

          {/* Divider */}
          <div className="hidden md:block w-8 mx-auto border-t border-border my-1" />
          <div className="md:hidden w-px h-8 my-auto bg-border flex-shrink-0" />

          {/* Section Links */}
          {links.map((link) => {
            const Icon = link.icon;
            const isActive = location.pathname === link.to;
            return (
              <Tooltip key={link.to}>
                <TooltipTrigger asChild>
                  <Link
                    to={link.to}
                    className={cn(
                      "flex flex-col md:flex-row items-center justify-center p-3 md:p-4 gap-1 md:gap-1 transition-colors min-w-[68px] md:min-w-0 flex-shrink-0",
                      isActive
                        ? "text-primary"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon className="h-5 w-5 md:h-6 md:w-6" />
                    <span className="text-[11px] leading-tight md:hidden">{link.label}</span>
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right" className="hidden md:block">
                  {link.label}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </nav>
    </TooltipProvider>
  );
};

export default SectionNavigation;
