"use client";

import { Surface } from "@/components/surface";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import { type Pin, PlaceSheet } from "./place-sheet";

const dot = "block border-2 border-on-night shadow-e2";
const VISITED = `${dot} size-5 rounded-full bg-night`;
const WISHED = `${dot} size-4.5 rotate-45 rounded-[2px] bg-chart-1`;
/** The pin that was pressed, or whose line is under the mouse or has the keyboard: larger, with an ink ring. */
const PRESSED = "transition-transform group-aria-expanded:scale-150 group-aria-expanded:ring-2 group-aria-expanded:ring-ink group-data-over:scale-150 group-data-over:ring-2 group-data-over:ring-ink";

/** Places on one spot (two of the same street, without a number) share a pin, known by its position. */
export const spotOf = (p: Pin) => `${p.latitude},${p.longitude}`;
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The map, with Leaflet, loaded only here, and the sheet of the pin that was pressed. Tiles come from OpenStreetMap's
 * standard server under its usage policy (https://operations.osmfoundation.org/policies/tiles/): the credit on the map,
 * only the tiles in view, no other referrer than the browser's own. With a finger, the page scrolls over the map and two
 * fingers move it. `open`: the spot that was pressed, told by `press`, with whether it was by the keyboard; `over`: the
 * place whose line the person is on; `beside`: the lists stand beside it and tell of the pin, in the place of a sheet.
 */
export function PinMap({ pins, open, press, over, beside }: { pins: Pin[]; open: string | null; press: (spot: string | null, byKey: boolean) => void; over: string | null; beside: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<{ L: typeof import("leaflet"); on: LeafletMap; pins: LayerGroup } | null>(null);
  const [failed, setFailed] = useState(false);
  const marks = useRef(new Map<string, HTMLElement>());
  const here = pins.filter((p) => spotOf(p) === open);
  const data = JSON.stringify(pins.map(({ name, wished, latitude, longitude }) => ({ name, wished, latitude, longitude })));

  const pressed = useEffectEvent(press);

  useEffect(() => {
    let made: LeafletMap | undefined;
    let sized: ResizeObserver | undefined;
    let gone = false;
    void (async () => {
      const [L] = await Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]);
      if (gone || !box.current) return;
      const finger = window.matchMedia("(pointer: coarse)").matches;
      made = L.map(box.current, { scrollWheelZoom: false, dragging: !finger, maxZoom: 19 });
      made.attributionControl.setPrefix(false);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">colaboradores do OpenStreetMap</a>',
      }).addTo(made);
      made.on("click", () => pressed(null, false));
      sized = new ResizeObserver(() => made?.invalidateSize({ pan: false }));
      sized.observe(box.current);
      setMap({ L, on: made, pins: L.layerGroup() });
    })().catch(() => setFailed(true));
    return () => {
      gone = true;
      sized?.disconnect();
      made?.remove();
    };
  }, []);

  // The pins, drawn again only when what the map shows changes.
  useEffect(() => {
    if (!map) return;
    const { L } = map;
    const shown = JSON.parse(data) as Pin[];
    const spots = [...new Set(shown.map(spotOf))].map((spot) => [spot, shown.filter((p) => spotOf(p) === spot)] as const);
    const known = marks.current;
    known.clear();
    map.pins.clearLayers();
    map.on.fitBounds(L.latLngBounds(shown.map((p) => [p.latitude, p.longitude])), { padding: [32, 32], maxZoom: 16, animate: false });
    map.pins.addTo(map.on);
    for (const [spot, places] of spots) {
      const names = places.map((p) => p.name).join(", ");
      const mark = L.marker([places[0].latitude, places[0].longitude], {
        title: names,
        riseOnHover: true,
        icon: L.divIcon({ className: "group flex items-center justify-center", html: `<span class="${places.every((p) => p.wished) ? WISHED : VISITED} ${PRESSED}"></span>`, iconSize: [36, 36] }),
      }).addTo(map.pins);
      const el = mark.getElement() as HTMLElement;
      el.setAttribute("aria-label", names);
      el.setAttribute("aria-expanded", "false");
      mark.on("click", () => pressed(spot, false));
      el.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        pressed(spot, true);
      });
      known.set(spot, el);
    }
  }, [map, data]);

  // The pressed pin, and the part of the map that its sheet leaves in sight.
  const shown = here.length > 0;
  useEffect(() => {
    if (!map || !box.current) return;
    map.on.invalidateSize({ pan: false });
    const known = marks.current;
    const el = open ? known.get(open) : undefined;
    if (!el || !shown) return;
    el.setAttribute("aria-expanded", "true");
    el.style.zIndex = "1000";
    const [latitude, longitude] = (open as string).split(",").map(Number);
    const area = box.current.getBoundingClientRect();
    const sheet = box.current.parentElement?.querySelector("[data-sheet]");
    let height = area.height;
    if (sheet && getComputedStyle(sheet).position === "sticky") {
      const page = document.documentElement;
      const by = Math.min(area.top - 8, page.scrollHeight - page.clientHeight - window.scrollY);
      window.scrollBy({ top: by, behavior: still() ? "instant" : "smooth" });
      const foot = page.clientHeight - sheet.getBoundingClientRect().height - parseFloat(getComputedStyle(sheet).bottom);
      height = Math.min(height, foot - (area.top - by));
    }
    const at = map.on.latLngToContainerPoint([latitude, longitude]);
    const out = at.x < 40 || at.x > area.width - 40 || at.y < 40 || at.y > height - 40;
    if (out) map.on.panBy([at.x - area.width / 2, at.y - height / 2], { animate: !still() });
    return () => {
      el.setAttribute("aria-expanded", "false");
      el.style.zIndex = "";
    };
  }, [map, data, open, shown]);

  const line = pins.find((p) => p.id === over);
  const under = line && spotOf(line);
  useEffect(() => {
    const el = under ? marks.current.get(under) : undefined;
    if (!map || !el) return;
    el.dataset.over = "";
    const before = el.style.zIndex;
    el.style.zIndex = "1000";
    return () => {
      delete el.dataset.over;
      el.style.zIndex = before;
    };
  }, [map, data, under]);

  const close = () => {
    const el = open ? marks.current.get(open) : undefined;
    press(null, false);
    (el ?? box.current)?.focus({ preventScroll: true });
  };

  if (failed) return <p className="text-muted">Não consegui abrir o mapa agora. Recarregue a página.</p>;
  return (
    <div
      className="relative flex flex-col gap-1 mapped:min-h-0 mapped:flex-1"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !shown) return;
        e.stopPropagation();
        close();
      }}
    >
      <div className="flex flex-col gap-1 wide:h-112 wide:flex-row wide:gap-4 mapped:h-full!">
        {/* Its own stacking context: Leaflet's layers would cover the sticky navigation. */}
        <Surface on="well" room="" ref={box} role="region" aria-label="Mapa dos lugares" className="isolate h-[55dvh] max-h-96 min-h-64 w-full min-w-0 border border-line wide:h-auto wide:max-h-none wide:flex-1" />
        {shown && !beside ? <PlaceSheet key={open} pins={here} close={close} /> : null}
      </div>
      <p className="flex flex-wrap items-center gap-x-4 text-meta text-muted mapped:absolute mapped:bottom-2 mapped:left-2 mapped:z-over mapped:rounded-full mapped:bg-card mapped:px-3 mapped:py-1 mapped:shadow-e1">
        <span className="flex items-center gap-1">
          <span aria-hidden className={VISITED} /> Já fomos
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className={WISHED} /> Quero ir
        </span>
        <span className="hidden pointer-coarse:inline">Use dois dedos para mover o mapa.</span>
      </p>
    </div>
  );
}
