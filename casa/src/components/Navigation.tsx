import { Home, Receipt, TrendingUp, TrendingDown, Calendar, Upload, BarChart3, Repeat, Sparkles, ShoppingCart } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

const Navigation = () => {
  const location = useLocation();

  const links = [
    { to: "/", icon: Home, label: "Início" },
    { to: "/transacoes", icon: Receipt, label: "Transações" },
    { to: "/recebimentos", icon: TrendingUp, label: "Recebimentos" },
    { to: "/despesas", icon: TrendingDown, label: "Despesas" },
    { to: "/custos-recorrentes", icon: Repeat, label: "Recorrentes" },
    { to: "/resumo", icon: BarChart3, label: "Resumo" },
    { to: "/retrospectiva", icon: Sparkles, label: "Retrospectiva" },
    { to: "/lista-compras", icon: ShoppingCart, label: "Compras" },
    { to: "/organizacao", icon: Calendar, label: "Organização" },
    { to: "/importar", icon: Upload, label: "Importar" },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border z-50 md:border-t-0 md:border-r md:w-20 md:top-0 md:bottom-0 md:left-0 safe-area-bottom">
      <div className="flex md:flex-col overflow-x-auto md:overflow-y-auto md:h-full scrollbar-hide md:justify-start md:pt-8 md:gap-4">
        {links.map((link) => {
          const Icon = link.icon;
          const isActive = location.pathname === link.to;
          return (
            <Link
              key={link.to}
              to={link.to}
              className={cn(
                "flex flex-col md:flex-row items-center justify-center p-3 md:p-4 gap-0.5 md:gap-1 transition-colors min-w-[70px] md:min-w-0 flex-shrink-0",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-5 w-5 md:h-6 md:w-6" />
              <span className="text-xs md:hidden leading-tight">{link.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default Navigation;
