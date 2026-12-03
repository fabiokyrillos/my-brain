import { useMemo } from 'react';
import { Trophy, Globe, MapPin, Star, Plane, Award } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { countries, brazilStates, continents, brazilRegions } from '@/data/countries';
import { motion } from 'framer-motion';

interface TravelBadgesProps {
  visitedCountries: string[];
  visitedStates: string[];
}

interface BadgeDef {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  check: (vc: Set<string>, vs: Set<string>) => boolean;
}

const badges: BadgeDef[] = [
  {
    id: 'first_country',
    label: 'Primeiro Passo',
    description: 'Visitou o primeiro país',
    icon: <Plane className="h-5 w-5" />,
    check: (vc) => vc.size >= 1,
  },
  {
    id: '5_countries',
    label: 'Explorador',
    description: '5 países visitados',
    icon: <Globe className="h-5 w-5" />,
    check: (vc) => vc.size >= 5,
  },
  {
    id: '10_countries',
    label: 'Viajante',
    description: '10 países visitados',
    icon: <Globe className="h-5 w-5" />,
    check: (vc) => vc.size >= 10,
  },
  {
    id: '25_countries',
    label: 'Cidadão do Mundo',
    description: '25 países visitados',
    icon: <Award className="h-5 w-5" />,
    check: (vc) => vc.size >= 25,
  },
  {
    id: '50_countries',
    label: 'Globetrotter',
    description: '50 países visitados',
    icon: <Trophy className="h-5 w-5" />,
    check: (vc) => vc.size >= 50,
  },
  {
    id: 'south_america',
    label: 'América do Sul',
    description: 'Visitou todos os países da América do Sul',
    icon: <Star className="h-5 w-5" />,
    check: (vc) => {
      const sa = countries.filter(c => c.continent === 'América do Sul');
      return sa.every(c => vc.has(c.code));
    },
  },
  {
    id: 'all_continents',
    label: 'Todos os Continentes',
    description: 'Visitou pelo menos 1 país de cada continente',
    icon: <Trophy className="h-5 w-5" />,
    check: (vc) => {
      return continents.every(cont => {
        return countries.some(c => c.continent === cont && vc.has(c.code));
      });
    },
  },
  {
    id: 'first_state',
    label: 'Turista Nacional',
    description: 'Visitou o primeiro estado',
    icon: <MapPin className="h-5 w-5" />,
    check: (_, vs) => vs.size >= 1,
  },
  {
    id: 'nordeste',
    label: 'Rei do Nordeste',
    description: 'Visitou todos os estados do Nordeste',
    icon: <Star className="h-5 w-5" />,
    check: (_, vs) => {
      const ne = brazilStates.filter(s => s.region === 'Nordeste');
      return ne.every(s => vs.has(s.code));
    },
  },
  {
    id: 'sudeste',
    label: 'Sudeste Completo',
    description: 'Visitou todos os estados do Sudeste',
    icon: <Star className="h-5 w-5" />,
    check: (_, vs) => {
      const se = brazilStates.filter(s => s.region === 'Sudeste');
      return se.every(s => vs.has(s.code));
    },
  },
  {
    id: 'sul',
    label: 'Sul Completo',
    description: 'Visitou todos os estados do Sul',
    icon: <Star className="h-5 w-5" />,
    check: (_, vs) => {
      const su = brazilStates.filter(s => s.region === 'Sul');
      return su.every(s => vs.has(s.code));
    },
  },
  {
    id: 'all_regions',
    label: 'Todas as Regiões',
    description: 'Visitou pelo menos 1 estado de cada região',
    icon: <Award className="h-5 w-5" />,
    check: (_, vs) => {
      return brazilRegions.every(region => {
        return brazilStates.some(s => s.region === region && vs.has(s.code));
      });
    },
  },
  {
    id: 'all_states',
    label: 'Brasil Completo',
    description: 'Visitou todos os 27 estados',
    icon: <Trophy className="h-5 w-5" />,
    check: (_, vs) => vs.size >= 27,
  },
];

export function TravelBadges({ visitedCountries, visitedStates }: TravelBadgesProps) {
  const vcSet = useMemo(() => new Set(visitedCountries), [visitedCountries]);
  const vsSet = useMemo(() => new Set(visitedStates), [visitedStates]);

  const earned = useMemo(() => {
    return badges.filter(b => b.check(vcSet, vsSet));
  }, [vcSet, vsSet]);

  const locked = useMemo(() => {
    return badges.filter(b => !b.check(vcSet, vsSet));
  }, [vcSet, vsSet]);

  return (
    <Card className="p-4 space-y-3">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <Trophy className="h-4 w-4 text-primary" /> Conquistas ({earned.length}/{badges.length})
      </h3>
      
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
        {earned.map((badge, i) => (
          <motion.div
            key={badge.id}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: i * 0.05 }}
            className="flex items-center gap-2 p-2.5 rounded-lg border border-primary/40 bg-primary/10"
          >
            <div className="text-primary flex-shrink-0">{badge.icon}</div>
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">{badge.label}</p>
              <p className="text-xs text-muted-foreground truncate">{badge.description}</p>
            </div>
          </motion.div>
        ))}
        {locked.map((badge) => (
          <div
            key={badge.id}
            className="flex items-center gap-2 p-2.5 rounded-lg border border-border bg-muted/30 opacity-50"
          >
            <div className="text-muted-foreground flex-shrink-0">{badge.icon}</div>
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">{badge.label}</p>
              <p className="text-xs text-muted-foreground truncate">{badge.description}</p>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
