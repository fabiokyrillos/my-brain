import { useEffect, useRef, memo } from 'react';
import { brazilStates } from '@/data/countries';

interface BrazilMapSVGProps {
  visitedStates: string[];
  onStateClick: (code: string) => void;
  highlightRegion?: string;
}

const extractStateCode = (id: string): string => {
  return id.replace('BR-', '');
};

const REGION_COLORS: Record<string, string> = {
  "Norte": "#22c55e",
  "Nordeste": "#f97316",
  "Centro-Oeste": "#eab308",
  "Sudeste": "#3b82f6",
  "Sul": "#a855f7",
};

const DEFAULT_VIEWBOX = '0 0 612.51611 639.04297';
const VIEWBOX_PADDING = 15;

function computeBBox(svg: SVGSVGElement, codes: Set<string>): string | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let found = false;
  codes.forEach(code => {
    const path = svg.querySelector(`path#BR-${CSS.escape(code)}`) as SVGGraphicsElement | null;
    if (!path) return;
    const box = path.getBBox();
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
    found = true;
  });
  if (!found) return null;
  const p = VIEWBOX_PADDING;
  return `${minX - p} ${minY - p} ${maxX - minX + p * 2} ${maxY - minY + p * 2}`;
}

export const BrazilMapSVG = memo(function BrazilMapSVG({ visitedStates, onStateClick, highlightRegion }: BrazilMapSVGProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const regionStateCodes = highlightRegion
    ? new Set(brazilStates.filter(s => s.region === highlightRegion).map(s => s.code))
    : null;

  useEffect(() => {
    const loadSVG = async () => {
      if (!containerRef.current) return;
      
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}maps/brazil.svg`);
        const svgText = await response.text();
        
        const tooltip = document.createElement('div');
        tooltip.className = 'fixed z-50 px-2 py-1 text-xs font-medium bg-popover text-popover-foreground border border-border rounded shadow-lg pointer-events-none opacity-0 transition-opacity duration-150';
        tooltip.style.transform = 'translate(-50%, -100%)';
        document.body.appendChild(tooltip);
        tooltipRef.current = tooltip;
        
        containerRef.current.innerHTML = svgText;
        
        const svg = containerRef.current.querySelector('svg');
        if (svg) {
          svgRef.current = svg;
          svg.setAttribute('viewBox', DEFAULT_VIEWBOX);
          svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
          svg.style.width = '100%';
          svg.style.height = 'auto';
          svg.style.maxWidth = '500px';
          svg.style.display = 'block';
          svg.style.margin = '0 auto';
          
          const paths = svg.querySelectorAll('path[id]');
          paths.forEach((path) => {
            const id = path.getAttribute('id');
            if (!id) return;
            
            const stateCode = extractStateCode(id);
            const isVisited = visitedStates.includes(stateCode);
            const state = brazilStates.find(s => s.code === stateCode);
            const stateName = state?.name || path.getAttribute('title') || stateCode;
            const isInRegion = regionStateCodes ? regionStateCodes.has(stateCode) : true;
            
            if (regionStateCodes && !isInRegion) {
              (path as SVGPathElement).style.fill = 'hsl(var(--muted-foreground) / 0.08)';
              (path as SVGPathElement).style.stroke = 'hsl(var(--border) / 0.3)';
              (path as SVGPathElement).style.strokeWidth = '0.3';
              (path as SVGPathElement).style.cursor = 'default';
              (path as SVGPathElement).style.opacity = '0.4';
            } else {
              const regionColor = state ? REGION_COLORS[state.region] : undefined;
              if (isVisited) {
                (path as SVGPathElement).style.fill = highlightRegion && regionColor
                  ? regionColor
                  : 'hsl(var(--primary))';
              } else {
                (path as SVGPathElement).style.fill = 'hsl(var(--muted-foreground) / 0.3)';
              }
              (path as SVGPathElement).style.stroke = 'hsl(var(--border))';
              (path as SVGPathElement).style.strokeWidth = '0.5';
              (path as SVGPathElement).style.cursor = 'pointer';
              (path as SVGPathElement).style.opacity = '1';
            }
            (path as SVGPathElement).style.transition = 'fill 0.2s ease, opacity 0.3s ease';
            
            path.addEventListener('mouseenter', () => {
              if (regionStateCodes && !isInRegion) return;
              (path as SVGPathElement).style.opacity = '0.8';
              if (tooltip) {
                tooltip.textContent = `${stateName} (${stateCode})${isVisited ? ' ✓' : ''}`;
                tooltip.style.opacity = '1';
              }
            });
            path.addEventListener('mousemove', (e) => {
              if (tooltip) {
                tooltip.style.left = `${(e as MouseEvent).clientX}px`;
                tooltip.style.top = `${(e as MouseEvent).clientY - 10}px`;
              }
            });
            path.addEventListener('mouseleave', () => {
              if (regionStateCodes && !isInRegion) return;
              (path as SVGPathElement).style.opacity = '1';
              if (tooltip) tooltip.style.opacity = '0';
            });
            path.addEventListener('click', () => {
              const el = path as SVGPathElement;
              el.style.transform = 'scale(1.06)';
              el.style.transformOrigin = 'center';
              setTimeout(() => { el.style.transform = 'scale(1)'; }, 200);
              onStateClick(stateCode);
            });
          });
          // Zoom to region
          if (regionStateCodes) {
            const vb = computeBBox(svg, regionStateCodes);
            if (vb) {
              requestAnimationFrame(() => {
                svg.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
                svg.setAttribute('viewBox', vb);
                setTimeout(() => { svg.style.transition = ''; }, 650);
              });
            }
          }
        }
      } catch (error) {
        console.error('Failed to load Brazil map SVG:', error);
      }
    };

    loadSVG();
    
    return () => {
      if (tooltipRef.current) {
        tooltipRef.current.remove();
      }
    };
  }, [visitedStates, onStateClick, highlightRegion]);

  return (
    <div 
      ref={containerRef} 
      className="w-full overflow-visible rounded-lg bg-muted/50 p-4"
    />
  );
});

export default BrazilMapSVG;
