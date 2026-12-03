import { useEffect, useRef, useState, useCallback, memo } from 'react';
import { countries } from '@/data/countries';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

const DEFAULT_VIEWBOX = '0 0 1009.6727 665.96301';
const VIEWBOX_PADDING = 20;

interface WorldMapSVGProps {
  visitedCountries: string[];
  onCountryClick: (code: string) => void;
  highlightContinent?: string;
}

function computeBBox(svg: SVGSVGElement, codes: Set<string>): string | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let found = false;
  codes.forEach(code => {
    const path = svg.querySelector(`path#${CSS.escape(code)}`) as SVGGraphicsElement | null;
    if (path) {
      const box = path.getBBox();
      minX = Math.min(minX, box.x);
      minY = Math.min(minY, box.y);
      maxX = Math.max(maxX, box.x + box.width);
      maxY = Math.max(maxY, box.y + box.height);
      found = true;
    }
  });
  if (!found) return null;
  const p = VIEWBOX_PADDING;
  return `${minX - p} ${minY - p} ${maxX - minX + p * 2} ${maxY - minY + p * 2}`;
}

export const WorldMapSVG = memo(function WorldMapSVG({ visitedCountries, onCountryClick, highlightContinent }: WorldMapSVGProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const isPanning = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });

  const continentCountryCodes = highlightContinent
    ? new Set(countries.filter(c => c.continent === highlightContinent).map(c => c.code))
    : null;

  const applyTransform = useCallback(() => {
    if (svgRef.current) {
      const g = svgRef.current.querySelector('g#map-content') as SVGGElement;
      if (g) {
        g.setAttribute('transform', `translate(${translate.x},${translate.y}) scale(${scale})`);
      }
    }
  }, [scale, translate]);

  useEffect(() => {
    applyTransform();
  }, [applyTransform]);

  // Remove separate zoom effect - handled inside loadSVG now

  const handleZoomIn = () => setScale(s => Math.min(s * 1.4, 8));
  const handleZoomOut = () => setScale(s => Math.max(s / 1.4, 0.5));
  const handleReset = () => { setScale(1); setTranslate({ x: 0, y: 0 }); };

  useEffect(() => {
    const loadSVG = async () => {
      if (!containerRef.current) return;
      
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}maps/world.svg`);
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
          svg.setAttribute('viewBox', '0 0 1009.6727 665.96301');
          svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
          svg.style.width = '100%';
          svg.style.height = 'auto';
          svg.style.maxWidth = '100%';
          svg.style.display = 'block';
          svg.style.cursor = 'grab';

          const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
          g.id = 'map-content';
          while (svg.childNodes.length > 0) {
            g.appendChild(svg.childNodes[0]);
          }
          svg.appendChild(g);

          svg.addEventListener('wheel', (e) => {
            e.preventDefault();
            const delta = e.deltaY > 0 ? 0.85 : 1.18;
            setScale(s => Math.min(Math.max(s * delta, 0.5), 8));
          }, { passive: false });

          svg.addEventListener('mousedown', (e) => {
            if ((e.target as Element).tagName === 'path') return;
            isPanning.current = true;
            lastPos.current = { x: e.clientX, y: e.clientY };
            svg.style.cursor = 'grabbing';
          });
          window.addEventListener('mousemove', (e) => {
            if (!isPanning.current) return;
            const dx = e.clientX - lastPos.current.x;
            const dy = e.clientY - lastPos.current.y;
            lastPos.current = { x: e.clientX, y: e.clientY };
            setTranslate(t => ({ x: t.x + dx / scale, y: t.y + dy / scale }));
          });
          window.addEventListener('mouseup', () => {
            isPanning.current = false;
            if (svg) svg.style.cursor = 'grab';
          });

          let lastTouch: Touch | null = null;
          let lastTouchDist: number | null = null;
          svg.addEventListener('touchstart', (e) => {
            if (e.touches.length === 1) lastTouch = e.touches[0];
            else if (e.touches.length === 2) lastTouchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
          }, { passive: true });
          svg.addEventListener('touchmove', (e) => {
            if (e.touches.length === 1 && lastTouch) {
              const dx = e.touches[0].clientX - lastTouch.clientX;
              const dy = e.touches[0].clientY - lastTouch.clientY;
              lastTouch = e.touches[0];
              setTranslate(t => ({ x: t.x + dx / scale, y: t.y + dy / scale }));
              e.preventDefault();
            } else if (e.touches.length === 2 && lastTouchDist) {
              const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
              setScale(s => Math.min(Math.max(s * (dist / lastTouchDist!), 0.5), 8));
              lastTouchDist = dist;
              e.preventDefault();
            }
          }, { passive: false });
          svg.addEventListener('touchend', () => { lastTouch = null; lastTouchDist = null; });
          
          const paths = svg.querySelectorAll('path[id]');
          paths.forEach((path) => {
            const countryCode = path.getAttribute('id');
            if (!countryCode) return;
            
            const isVisited = visitedCountries.includes(countryCode);
            const country = countries.find(c => c.code === countryCode);
            const countryName = country ? `${country.emoji} ${country.name}` : path.getAttribute('title') || countryCode;
            const isInContinent = continentCountryCodes ? continentCountryCodes.has(countryCode) : true;
            
            if (continentCountryCodes && !isInContinent) {
              (path as SVGPathElement).style.fill = 'hsl(var(--muted-foreground) / 0.08)';
              (path as SVGPathElement).style.stroke = 'hsl(var(--border) / 0.3)';
              (path as SVGPathElement).style.strokeWidth = '0.2';
              (path as SVGPathElement).style.cursor = 'default';
              (path as SVGPathElement).style.opacity = '0.4';
            } else {
              (path as SVGPathElement).style.fill = isVisited 
                ? 'hsl(var(--primary))' 
                : 'hsl(var(--muted-foreground) / 0.3)';
              (path as SVGPathElement).style.stroke = 'hsl(var(--border))';
              (path as SVGPathElement).style.strokeWidth = '0.3';
              (path as SVGPathElement).style.cursor = 'pointer';
              (path as SVGPathElement).style.opacity = '1';
            }
            (path as SVGPathElement).style.transition = 'fill 0.2s ease, opacity 0.3s ease';
            
            path.addEventListener('mouseenter', () => {
              if (continentCountryCodes && !isInContinent) return;
              (path as SVGPathElement).style.opacity = '0.8';
              if (tooltip) {
                tooltip.textContent = `${countryName}${isVisited ? ' ✓' : ''}`;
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
              if (continentCountryCodes && !isInContinent) return;
              (path as SVGPathElement).style.opacity = '1';
              if (tooltip) tooltip.style.opacity = '0';
            });
            path.addEventListener('click', (e) => {
              e.stopPropagation();
              const el = path as SVGPathElement;
              el.style.transform = 'scale(1.08)';
              el.style.transformOrigin = 'center';
              setTimeout(() => { el.style.transform = 'scale(1)'; }, 200);
              onCountryClick(countryCode);
            });
          });

          // Zoom to continent if filtered
          if (continentCountryCodes) {
            const vb = computeBBox(svg, continentCountryCodes);
            if (vb) {
              setScale(1);
              setTranslate({ x: 0, y: 0 });
              requestAnimationFrame(() => {
                svg.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
                svg.setAttribute('viewBox', vb);
                setTimeout(() => { svg.style.transition = ''; }, 650);
              });
            }
          }
        }
      } catch (error) {
        console.error('Failed to load world map SVG:', error);
      }
    };

    loadSVG();
    
    return () => {
      if (tooltipRef.current) {
        tooltipRef.current.remove();
      }
    };
  }, [visitedCountries, onCountryClick, highlightContinent]);

  return (
    <div className="relative">
      <div className="absolute top-2 right-2 z-10 flex flex-col gap-1">
        <Button variant="outline" size="icon" className="h-7 w-7" onClick={handleZoomIn}><ZoomIn className="h-3.5 w-3.5" /></Button>
        <Button variant="outline" size="icon" className="h-7 w-7" onClick={handleZoomOut}><ZoomOut className="h-3.5 w-3.5" /></Button>
        <Button variant="outline" size="icon" className="h-7 w-7" onClick={handleReset}><RotateCcw className="h-3.5 w-3.5" /></Button>
      </div>
      <div ref={containerRef} className="w-full overflow-hidden rounded-lg bg-muted/50 p-2" />
    </div>
  );
});

export default WorldMapSVG;
