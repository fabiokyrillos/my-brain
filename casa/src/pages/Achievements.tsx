import { useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDestinations } from '@/hooks/travel/useDestinations';
import { useTips } from '@/hooks/travel/useTips';
import { useVisitedCountries, useVisitedStates } from '@/hooks/useVisitedPlaces';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ArrowLeft, Trophy, MapPin, Lightbulb, Globe, Star, CheckCircle, Loader2, Compass, Award, Plane, Navigation } from 'lucide-react';
import { countries, brazilStates, continents, brazilRegions } from '@/data/countries';
import { cn } from '@/lib/utils';
import confetti from 'canvas-confetti';

interface Achievement {
  icon: React.ReactNode;
  title: string;
  description: string;
  current: number;
  target: number;
  category: string;
}

const Achievements = () => {
  const navigate = useNavigate();
  const { data: destinations, isLoading: ld } = useDestinations();
  const { data: tips, isLoading: lt } = useTips();
  const { data: visitedCountries = [] } = useVisitedCountries();
  const { data: visitedStates = [] } = useVisitedStates();
  const confettiFired = useRef(false);

  const totalTips = tips?.length || 0;
  const beenThere = tips?.filter(t => t.status === 'been_there').length || 0;
  const countriesCount = visitedCountries.length;
  const statesCount = visitedStates.length;

  const vcSet = useMemo(() => new Set(visitedCountries), [visitedCountries]);
  const vsSet = useMemo(() => new Set(visitedStates), [visitedStates]);

  const continentsVisited = useMemo(() => {
    return continents.filter(cont => countries.some(c => c.continent === cont && vcSet.has(c.code))).length;
  }, [vcSet]);

  // Regional helpers
  const regionComplete = (region: string) => {
    const states = brazilStates.filter(s => s.region === region);
    return states.length > 0 && states.every(s => vsSet.has(s.code));
  };

  const achievements: Achievement[] = [
    // Países
    { icon: <Plane className="h-5 w-5" />, title: 'Primeiro Passo', description: 'Visite seu primeiro país', current: Math.min(countriesCount, 1), target: 1, category: 'Países' },
    { icon: <Globe className="h-5 w-5" />, title: 'Explorador Iniciante', description: 'Visite 5 países', current: Math.min(countriesCount, 5), target: 5, category: 'Países' },
    { icon: <Globe className="h-5 w-5" />, title: 'Viajante Experiente', description: 'Visite 10 países', current: Math.min(countriesCount, 10), target: 10, category: 'Países' },
    { icon: <Award className="h-5 w-5" />, title: 'Cidadão do Mundo', description: 'Visite 25 países', current: Math.min(countriesCount, 25), target: 25, category: 'Países' },
    { icon: <Trophy className="h-5 w-5" />, title: 'Globetrotter', description: 'Visite 50 países', current: Math.min(countriesCount, 50), target: 50, category: 'Países' },
    { icon: <Star className="h-5 w-5" />, title: 'Lendário', description: 'Visite 100 países', current: Math.min(countriesCount, 100), target: 100, category: 'Países' },
    // Estados
    { icon: <MapPin className="h-5 w-5" />, title: 'Conhecendo o Brasil', description: 'Visite seu primeiro estado brasileiro', current: Math.min(statesCount, 1), target: 1, category: 'Estados' },
    { icon: <Navigation className="h-5 w-5" />, title: 'Turista Nacional', description: 'Visite 10 estados brasileiros', current: Math.min(statesCount, 10), target: 10, category: 'Estados' },
    { icon: <Star className="h-5 w-5" />, title: 'Brasil Completo', description: 'Visite todos os 27 estados brasileiros', current: Math.min(statesCount, 27), target: 27, category: 'Estados' },
    // Regiões do Brasil
    ...brazilRegions.map(region => {
      const states = brazilStates.filter(s => s.region === region);
      const visited = states.filter(s => vsSet.has(s.code)).length;
      return {
        icon: <MapPin className="h-5 w-5" />,
        title: `${region} Completo`,
        description: `Visite todos os ${states.length} estados do ${region}`,
        current: Math.min(visited, states.length),
        target: states.length,
        category: 'Regiões',
      };
    }),
    // Continentes
    { icon: <Globe className="h-5 w-5" />, title: 'Continental', description: 'Visite todos os países de um continente', current: continents.filter(cont => { const cs = countries.filter(c => c.continent === cont); return cs.length > 0 && cs.every(c => vcSet.has(c.code)); }).length, target: 1, category: 'Continentes' },
    { icon: <Compass className="h-5 w-5" />, title: 'Todos os Continentes', description: 'Visite pelo menos um país de cada continente', current: Math.min(continentsVisited, continents.length), target: continents.length, category: 'Continentes' },
    // Dicas
    { icon: <Star className="h-5 w-5" />, title: 'Planejador', description: 'Adicione sua primeira dica de viagem', current: Math.min(totalTips, 1), target: 1, category: 'Dicas' },
    { icon: <Lightbulb className="h-5 w-5" />, title: 'Colecionador', description: 'Adicione 10 dicas de viagem', current: Math.min(totalTips, 10), target: 10, category: 'Dicas' },
    { icon: <CheckCircle className="h-5 w-5" />, title: 'Realizador', description: 'Visite 10 lugares das suas dicas', current: Math.min(beenThere, 10), target: 10, category: 'Dicas' },
  ];

  const unlockedCount = achievements.filter(a => a.current >= a.target).length;
  const overallProgress = Math.round((unlockedCount / achievements.length) * 100);

  // Confetti on first render if there are unlocked achievements
  useEffect(() => {
    if (!confettiFired.current && unlockedCount > 0) {
      confettiFired.current = true;
      setTimeout(() => {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 }, colors: ['#f59e0b', '#3b82f6', '#10b981', '#8b5cf6'] });
      }, 400);
    }
  }, [unlockedCount]);

  const categoryIcons: Record<string, React.ReactNode> = {
    'Países': <Globe className="h-4 w-4" />,
    'Estados': <MapPin className="h-4 w-4" />,
    'Regiões': <Navigation className="h-4 w-4" />,
    'Continentes': <Compass className="h-4 w-4" />,
    'Dicas': <Star className="h-4 w-4" />,
  };

  const categoriesOrder = ['Países', 'Estados', 'Regiões', 'Continentes', 'Dicas'];

  if (ld || lt) return <div className="flex-1 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-5 w-5" /></Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Trophy className="h-6 w-6 text-yellow-500" />
              Conquistas
            </h1>
            <p className="text-muted-foreground text-sm">{unlockedCount} de {achievements.length} desbloqueadas</p>
          </div>
        </div>

        {/* Overall Progress */}
        <Card className="p-5 border-primary/30">
          <div className="flex items-center gap-4 mb-3">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Trophy className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1">
              <h2 className="font-semibold text-foreground">Progresso Geral</h2>
              <p className="text-sm text-muted-foreground">{unlockedCount} conquistas desbloqueadas</p>
            </div>
            <div className="bg-primary text-primary-foreground text-sm font-bold px-3 py-1 rounded-full">
              {overallProgress}%
            </div>
          </div>
          <Progress value={overallProgress} className="h-2.5" />
        </Card>

        {/* Stats Grid */}
        <div className="grid grid-cols-4 gap-3">
          {[
            { icon: <Globe className="h-5 w-5 text-primary" />, value: countriesCount, label: 'Países' },
            { icon: <MapPin className="h-5 w-5 text-primary" />, value: statesCount, label: 'Estados BR' },
            { icon: <Compass className="h-5 w-5 text-primary" />, value: continentsVisited, label: 'Continentes' },
            { icon: <Star className="h-5 w-5 text-primary" />, value: beenThere, label: 'Visitados' },
          ].map((stat, i) => (
            <Card key={i} className="p-4 text-center border-border/50">
              <div className="flex justify-center mb-1">{stat.icon}</div>
              <p className="text-2xl font-bold text-foreground">{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </Card>
          ))}
        </div>

        {/* Achievement Categories */}
        {categoriesOrder.map(category => {
          const catAchievements = achievements.filter(a => a.category === category);
          if (catAchievements.length === 0) return null;
          return (
            <div key={category} className="space-y-3">
              <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                {categoryIcons[category]} {category}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {catAchievements.map((achievement, i) => {
                  const unlocked = achievement.current >= achievement.target;
                  const progressPct = Math.min(100, Math.round((achievement.current / achievement.target) * 100));
                  return (
                    <Card key={i} className={cn(
                      'p-4 transition-all border-border/50',
                      unlocked && 'border-primary/40 bg-primary/5'
                    )}>
                      <div className="flex items-start gap-3 mb-3">
                        <div className={cn(
                          'w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0',
                          unlocked ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                        )}>
                          {achievement.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className={cn('font-semibold text-sm', unlocked ? 'text-foreground' : 'text-muted-foreground')}>
                              {achievement.title}
                            </h3>
                            {unlocked && <CheckCircle className="h-4 w-4 text-primary flex-shrink-0" />}
                          </div>
                          <p className="text-xs text-muted-foreground">{achievement.description}</p>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">Progresso</span>
                          <span className={cn('text-xs font-medium', unlocked ? 'text-primary' : 'text-muted-foreground')}>
                            {achievement.current}/{achievement.target}
                          </span>
                        </div>
                        <Progress value={progressPct} className="h-1.5" />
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

export default Achievements;
