import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, Award, Trophy, CheckCircle, Loader2 } from "lucide-react";
import { useExperiencePlaces } from "@/hooks/useExperiences";
import { cn } from "@/lib/utils";

const getAchievements = (stats: {
  totalPlaces: number;
  totalVisits: number;
  uniqueTypes: number;
  uniqueCategories: number;
  totalItems: number;
  wishlistCount: number;
}) => [
  { icon: "🍽️", title: "Primeiro passo", desc: "Registre seu primeiro local", current: stats.totalPlaces, target: 1, category: "Exploração" },
  { icon: "🏅", title: "Explorador", desc: "Registre 5 locais", current: stats.totalPlaces, target: 5, category: "Exploração" },
  { icon: "🌟", title: "Habitué", desc: "Registre 10 locais", current: stats.totalPlaces, target: 10, category: "Exploração" },
  { icon: "🗺️", title: "Mestre gastronômico", desc: "Registre 25 locais", current: stats.totalPlaces, target: 25, category: "Exploração" },
  { icon: "🔄", title: "Cliente fiel", desc: "Faça 10 visitas", current: stats.totalVisits, target: 10, category: "Visitas" },
  { icon: "🎯", title: "Super frequentador", desc: "Faça 25 visitas", current: stats.totalVisits, target: 25, category: "Visitas" },
  { icon: "💯", title: "Centenário", desc: "Faça 100 visitas", current: stats.totalVisits, target: 100, category: "Visitas" },
  { icon: "🍕", title: "Eclético", desc: "Visite 3 tipos diferentes", current: stats.uniqueTypes, target: 3, category: "Diversidade" },
  { icon: "🌎", title: "Mundo em sabores", desc: "Experimente 5 categorias", current: stats.uniqueCategories, target: 5, category: "Diversidade" },
  { icon: "📋", title: "Gourmet", desc: "Avalie 10 itens consumidos", current: stats.totalItems, target: 10, category: "Detalhes" },
  { icon: "📝", title: "Crítico", desc: "Avalie 50 itens consumidos", current: stats.totalItems, target: 50, category: "Detalhes" },
  { icon: "❤️", title: "Sonhador", desc: "Tenha 5 locais na wishlist", current: stats.wishlistCount, target: 5, category: "Wishlist" },
];

const ExperienceAchievements = () => {
  const navigate = useNavigate();
  const { data: places = [], isLoading } = useExperiencePlaces();

  const stats = useMemo(() => {
    const totalPlaces = places.length;
    const totalVisits = places.reduce((s, p) => s + (p.visits?.length || 0), 0);
    const uniqueTypes = new Set(places.map((p) => p.type)).size;
    const catSet = new Set<string>();
    places.forEach((p) => p.categories?.forEach((c) => catSet.add(c.category)));
    const uniqueCategories = catSet.size;
    const wishlistCount = places.filter((p) => p.status === "wishlist").length;
    const totalItems = places.reduce(
      (sum, p) => sum + (p.visits || []).reduce((vs: number, v: any) => vs + (v.items?.length || 0), 0),
      0
    );
    return { totalPlaces, totalVisits, uniqueTypes, uniqueCategories, totalItems, wishlistCount };
  }, [places]);

  const achievements = useMemo(() => getAchievements(stats), [stats]);
  const completed = achievements.filter((a) => a.current >= a.target).length;
  const overallProgress = Math.round((completed / achievements.length) * 100);

  const categories = [...new Set(achievements.map((a) => a.category))];

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex-1 p-4 md:p-6 pb-28 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Trophy className="h-6 w-6 text-yellow-500" />
              Conquistas Gastronômicas
            </h1>
            <p className="text-sm text-muted-foreground">
              {completed} de {achievements.length} desbloqueadas
            </p>
          </div>
        </div>

        <Card className="p-5 border-primary/30">
          <div className="flex items-center gap-4 mb-3">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Award className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1">
              <h2 className="font-semibold">Progresso Geral</h2>
              <p className="text-sm text-muted-foreground">{completed} conquistas desbloqueadas</p>
            </div>
            <Badge className="text-sm px-3 py-1">{overallProgress}%</Badge>
          </div>
          <Progress value={overallProgress} className="h-2.5" />
        </Card>

        {categories.map((category) => {
          const catAchievements = achievements.filter((a) => a.category === category);
          return (
            <div key={category} className="space-y-3">
              <h2 className="text-lg font-semibold">{category}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {catAchievements.map((a, i) => {
                  const unlocked = a.current >= a.target;
                  const progress = Math.min((a.current / a.target) * 100, 100);
                  return (
                    <Card
                      key={i}
                      className={cn(
                        "p-4 transition-all",
                        unlocked && "border-primary/40 bg-primary/5"
                      )}
                    >
                      <div className="flex items-start gap-3 mb-3">
                        <span className={cn("text-2xl", !unlocked && "grayscale opacity-40")}>
                          {a.icon}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className={cn("font-semibold text-sm", unlocked ? "text-foreground" : "text-muted-foreground")}>
                              {a.title}
                            </h3>
                            {unlocked && <CheckCircle className="h-4 w-4 text-primary shrink-0" />}
                          </div>
                          <p className="text-xs text-muted-foreground">{a.desc}</p>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">Progresso</span>
                          <span className={cn("text-xs font-medium", unlocked ? "text-primary" : "text-muted-foreground")}>
                            {Math.min(a.current, a.target)}/{a.target}
                          </span>
                        </div>
                        <Progress value={progress} className="h-1.5" />
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ExperienceAchievements;
