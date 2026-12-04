import { brainHref } from "@/lib/brainLink";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Session } from "@supabase/supabase-js";
import { DateFilterProvider } from "@/contexts/DateFilterContext";
import { AnimatePresence } from "framer-motion";
import { AnimatedPageWrapper } from "@/components/AnimatedPageWrapper";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { TipsRealtimeListener } from "@/components/TipsRealtimeListener";
import { createIDBPersister } from "@/lib/offline/queryPersister";
import { setupServiceWorker } from "@/lib/offline/serviceWorker";
import { APP_VERSION } from "@/lib/version";
import SectionNavigation from "./components/SectionNavigation";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import HomeDashboard from "./pages/HomeDashboard";
import Transactions from "./pages/Transactions";
import Income from "./pages/Income";
import Expenses from "./pages/Expenses";
import Organization from "./pages/Organization";
import Import from "./pages/Import";
import Summary from "./pages/Summary";
import RecurringCosts from "./pages/RecurringCosts";
import Retrospective from "./pages/Retrospective";
import Auth from "./pages/Auth";
import ShoppingList from "./pages/ShoppingList";
import Profile from "./pages/Profile";
import WorldMap from "./pages/WorldMap";
import Destinations from "./pages/Destinations";
import DestinationDetail from "./pages/DestinationDetail";
import SubdestinationDetail from "./pages/SubdestinationDetail";
import TipDetail from "./pages/TipDetail";
import TipForm from "./pages/TipForm";
import Achievements from "./pages/Achievements";
import TravelShopping from "./pages/TravelShopping";
import ShoppingProduct from "./pages/ShoppingProduct";
import ShoppingStore from "./pages/ShoppingStore";
import TravelShoppingList from "./pages/TravelShoppingList";
import TravelDashboard from "./pages/TravelDashboard";
import TravelTimeline from "./pages/TravelTimeline";
import ImportantDates from "./pages/ImportantDates";
import ExperiencesDashboard from "./pages/ExperiencesDashboard";
import ExperiencePlaces from "./pages/ExperiencePlaces";
import ExperiencePlaceDetail from "./pages/ExperiencePlaceDetail";
import ExperienceMap from "./pages/ExperienceMap";
import ExperienceAchievements from "./pages/ExperienceAchievements";
import MealPlanner from "./pages/MealPlanner";
import MuralHistory from "./pages/MuralHistory";
import DuplicateTransactions from "./pages/DuplicateTransactions";
import Comparativo from "./pages/Comparativo";
import AllTips from "./pages/AllTips";
import NotFound from "./pages/NotFound";
import PendingInviteChecker from "./components/PendingInviteChecker";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 1000 * 60 * 60 * 24 * 30, // 30 days in cache
      staleTime: 1000 * 60 * 60, // 1h before background refetch
      retry: 1,
      refetchOnWindowFocus: false,
      networkMode: "offlineFirst",
    },
    mutations: {
      networkMode: "offlineFirst",
    },
  },
});

const persister = createIDBPersister();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Carregando...</div>;
  }

  if (!session) {
    // Under My Brain's domain there is one sign-in, and it is My Brain's: the
    // session is shared, so Casa's own login page would be a second door to
    // the same account. On Casa's own domains the page below stays.
    const brain = brainHref();
    if (brain) {
      window.location.replace(brain);
      return <div className="flex items-center justify-center min-h-screen">Carregando...</div>;
    }
    return <Navigate to="/auth" replace />;
  }

  return (
    <>
      <PendingInviteChecker />
      {children}
    </>
  );
};

const SectionContent = ({ section }: { section: "casa" | "financeiro" | "viagens" | "experiencias" }) => {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <AnimatedPageWrapper key={location.pathname}>
        <Routes location={location}>
          {section === "experiencias" ? (
            <>
              <Route path="dashboard" element={<ExperiencesDashboard />} />
              <Route path="locais" element={<ExperiencePlaces />} />
              <Route path="local/:id" element={<ExperiencePlaceDetail />} />
              <Route path="mapa" element={<ExperienceMap />} />
              <Route path="conquistas" element={<ExperienceAchievements />} />
              <Route path="*" element={<Navigate to="dashboard" replace />} />
            </>
          ) : section === "casa" ? (
            <>
              <Route path="dashboard" element={<HomeDashboard />} />
              <Route path="lista-compras" element={<ShoppingList />} />
              <Route path="organizacao" element={<Organization />} />
              <Route path="cardapio" element={<MealPlanner />} />
              <Route path="datas-importantes" element={<ImportantDates />} />
              <Route path="mural-historico" element={<MuralHistory />} />
              <Route path="retrospectiva" element={<Retrospective />} />
              <Route path="*" element={<Navigate to="dashboard" replace />} />
            </>
          ) : section === "viagens" ? (
            <>
              <Route path="dashboard" element={<TravelDashboard />} />
              <Route path="mapa" element={<WorldMap />} />
              <Route path="destinos" element={<Destinations />} />
              <Route path="destino/:id" element={<DestinationDetail />} />
              <Route path="subdestino/:id" element={<SubdestinationDetail />} />
              <Route path="dica/:id" element={<TipDetail />} />
              <Route path="nova-dica" element={<TipForm />} />
              <Route path="editar-dica/:id" element={<TipForm />} />
              <Route path="dicas" element={<AllTips />} />
              <Route path="conquistas" element={<Achievements />} />
              <Route path="timeline" element={<TravelTimeline />} />
              <Route path="compras" element={<TravelShopping />} />
              <Route path="compras/produto/:id" element={<ShoppingProduct />} />
              <Route path="compras/loja/:id" element={<ShoppingStore />} />
              <Route path="compras/lista/:id" element={<TravelShoppingList />} />
              <Route path="*" element={<Navigate to="dashboard" replace />} />
            </>
          ) : (
            <>
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="transacoes" element={<Transactions />} />
              <Route path="recebimentos" element={<Income />} />
              <Route path="despesas" element={<Expenses />} />
              <Route path="custos-recorrentes" element={<RecurringCosts />} />
              <Route path="resumo" element={<Summary />} />
              <Route path="importar" element={<Import />} />
              <Route path="duplicatas" element={<DuplicateTransactions />} />
              <Route path="comparativo" element={<Comparativo />} />
              <Route path="*" element={<Navigate to="dashboard" replace />} />
            </>
          )}
        </Routes>
      </AnimatedPageWrapper>
    </AnimatePresence>
  );
};
const SectionLayout = ({ section }: { section: "casa" | "financeiro" | "viagens" | "experiencias" }) => (
  <div className="min-h-screen w-full overflow-x-hidden">
    <SectionNavigation section={section} />
    <div className="md:ml-20 min-w-0">
      <SectionContent section={section} />
    </div>
  </div>
);

const App = () => {
  useEffect(() => {
    setupServiceWorker();
  }, []);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: 1000 * 60 * 60 * 24 * 30,
        // Bust the persisted cache whenever a new build is deployed so users
        // never see stale data after an update.
        buster: APP_VERSION,
      }}
    >
      <TooltipProvider>
        <DateFilterProvider>
          <Toaster />
          <Sonner />
          <OfflineIndicator />
          <TipsRealtimeListener />
          <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Routes>
              <Route path="/auth" element={<Auth />} />
              <Route
                path="/perfil"
                element={
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                }
              />
              <Route path="/configuracoes" element={<Navigate to="/perfil" replace />} />
              {/* Legacy redirects */}
              <Route path="/transacoes" element={<Navigate to="/financeiro/transacoes" replace />} />
              <Route path="/recebimentos" element={<Navigate to="/financeiro/recebimentos" replace />} />
              <Route path="/despesas" element={<Navigate to="/financeiro/despesas" replace />} />
              <Route path="/custos-recorrentes" element={<Navigate to="/financeiro/custos-recorrentes" replace />} />
              <Route path="/resumo" element={<Navigate to="/financeiro/resumo" replace />} />
              <Route path="/importar" element={<Navigate to="/financeiro/importar" replace />} />
              <Route path="/organizacao" element={<Navigate to="/casa/organizacao" replace />} />
              <Route path="/lista-compras" element={<Navigate to="/casa/lista-compras" replace />} />
              <Route path="/retrospectiva" element={<Navigate to="/casa/retrospectiva" replace />} />
              <Route path="/casa/mapa" element={<Navigate to="/viagens/mapa" replace />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <Home />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/casa/*"
                element={
                  <ProtectedRoute>
                    <SectionLayout section="casa" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/financeiro/*"
                element={
                  <ProtectedRoute>
                    <SectionLayout section="financeiro" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/viagens/*"
                element={
                  <ProtectedRoute>
                    <SectionLayout section="viagens" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/experiencias/*"
                element={
                  <ProtectedRoute>
                    <SectionLayout section="experiencias" />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </DateFilterProvider>
      </TooltipProvider>
    </PersistQueryClientProvider>
  );
};

export default App;
