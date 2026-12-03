import { useMemo } from 'react';
import type { Tip } from '@/types/travel';

/**
 * Normalize a string for comparison: lowercase, no accents, no extra spaces.
 */
function normalize(s: string | null | undefined): string {
  if (!s) return '';
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Token-based Jaccard similarity (fast, robust to word order).
 */
function tokenSimilarity(a: string, b: string): number {
  const tokensA = new Set(normalize(a).split(' ').filter(t => t.length >= 2));
  const tokensB = new Set(normalize(b).split(' ').filter(t => t.length >= 2));
  if (tokensA.size === 0 && tokensB.size === 0) return 0;
  let intersection = 0;
  tokensA.forEach(t => { if (tokensB.has(t)) intersection++; });
  const union = tokensA.size + tokensB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Levenshtein-like ratio for short titles (catches typos).
 */
function stringSimilarity(a: string, b: string): number {
  const s1 = normalize(a);
  const s2 = normalize(b);
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  const longer = s1.length > s2.length ? s1 : s2;
  const shorter = s1.length > s2.length ? s2 : s1;
  if (longer.includes(shorter) && shorter.length >= 4) return 0.85;
  // Simple char-overlap ratio
  let common = 0;
  for (const ch of new Set(shorter)) if (longer.includes(ch)) common++;
  return common / longer.length;
}

export interface DuplicateGroup {
  /** Stable id for the group (the first tip's id sorted) */
  id: string;
  tips: Tip[];
  /** 0-1 confidence score (higher = stronger match) */
  confidence: number;
  /** Why these were grouped */
  reason: string;
}

/**
 * Detects probable duplicate tips inside the same destination.
 * Two tips match if: same destination AND
 *  - title token similarity ≥ 0.6, OR
 *  - title string similarity ≥ 0.85, OR
 *  - same maps_url (when both present)
 */
export function useDuplicateTipsDetection(tips: Tip[] | undefined) {
  return useMemo<DuplicateGroup[]>(() => {
    if (!tips || tips.length < 2) return [];

    // Group by destination first to avoid O(n²) across whole list
    const byDest = new Map<string, Tip[]>();
    for (const t of tips) {
      const arr = byDest.get(t.destination_id) || [];
      arr.push(t);
      byDest.set(t.destination_id, arr);
    }

    const groups: DuplicateGroup[] = [];
    const visited = new Set<string>();

    for (const destTips of byDest.values()) {
      if (destTips.length < 2) continue;

      for (let i = 0; i < destTips.length; i++) {
        const a = destTips[i];
        if (visited.has(a.id)) continue;

        const cluster: Tip[] = [a];
        let bestScore = 0;
        const reasons: string[] = [];

        for (let j = i + 1; j < destTips.length; j++) {
          const b = destTips[j];
          if (visited.has(b.id)) continue;

          const tokenSim = tokenSimilarity(a.title, b.title);
          const strSim = stringSimilarity(a.title, b.title);
          const sameMaps = !!(a.maps_url && b.maps_url && a.maps_url === b.maps_url);

          const score = sameMaps ? 1 : Math.max(tokenSim, strSim);
          const matches = sameMaps || tokenSim >= 0.6 || strSim >= 0.85;

          if (matches) {
            cluster.push(b);
            bestScore = Math.max(bestScore, score);
            if (sameMaps && !reasons.includes('mesma URL do Maps')) reasons.push('mesma URL do Maps');
            else if (!reasons.includes('títulos similares')) reasons.push('títulos similares');
          }
        }

        if (cluster.length >= 2) {
          cluster.forEach(t => visited.add(t.id));
          const sortedIds = cluster.map(t => t.id).sort();
          groups.push({
            id: sortedIds[0],
            tips: cluster,
            confidence: bestScore,
            reason: reasons.join(' + ') || 'similares',
          });
        }
      }
    }

    // Sort by confidence (strongest first), then by group size
    return groups.sort((x, y) => y.confidence - x.confidence || y.tips.length - x.tips.length);
  }, [tips]);
}
