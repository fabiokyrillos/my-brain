"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap } from "leaflet";

type Pin = { id: string; name: string; facts: string; wished: boolean; latitude: number; longitude: number };

const VISITED = "block size-5 rounded-full border-2 border-white bg-neutral-900 shadow-md";
const WISHED = "block size-4.5 rotate-45 rounded-xs border-2 border-white bg-amber-500 shadow-md";

/** What a pin says when pressed; names are text, never HTML. */
function popup(pins: Pin[]) {
  const box = document.createElement("div");
  box.className = "flex flex-col gap-2 text-sm";
  for (const pin of pins) {
    const link = document.createElement("a");
    link.href = `/nos?ver=lugares&lugar=${pin.id}`;
    link.textContent = "Abrir o lugar";
    const name = document.createElement("strong");
    name.textContent = pin.name;
    const facts = document.createElement("span");
    facts.textContent = pin.wished ? `${pin.facts} · Quero ir` : pin.facts;
    const item = document.createElement("div");
    item.className = "flex flex-col wrap-anywhere";
    item.append(name, facts, link);
    box.append(item);
  }
  return box;
}

/**
 * The map, with Leaflet, loaded only here. Tiles come from OpenStreetMap's standard server under its usage policy
 * (https://operations.osmfoundation.org/policies/tiles/): the credit on the map, only the tiles in view, no other
 * referrer than the browser's own. With a finger, the page scrolls over the map and two fingers move it.
 */
export function PinMap({ pins, focus }: { pins: Pin[]; focus: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const data = JSON.stringify(pins); // the map is drawn again only when what it shows changes

  useEffect(() => {
    let map: LeafletMap | undefined;
    let gone = false;
    void (async () => {
      const [L] = await Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]);
      if (gone || !box.current) return;
      const finger = window.matchMedia("(pointer: coarse)").matches;
      map = L.map(box.current, { scrollWheelZoom: false, dragging: !finger, maxZoom: 19 });
      map.attributionControl.setPrefix(false);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">colaboradores do OpenStreetMap</a>',
      }).addTo(map);

      const shown = JSON.parse(data) as Pin[];
      map.fitBounds(L.latLngBounds(shown.map((p) => [p.latitude, p.longitude])), { padding: [32, 32], maxZoom: 16, animate: false });
      // Places on one spot (two of the same street, without a number) share a pin.
      const drawn = new Set<Pin>();
      for (const { latitude, longitude } of shown) {
        const here = shown.filter((p) => !drawn.has(p) && p.latitude === latitude && p.longitude === longitude);
        if (here.length === 0) continue;
        here.forEach((p) => drawn.add(p));
        const names = here.map((p) => p.name).join(", ");
        const marker = L.marker([latitude, longitude], {
          title: names,
          alt: names,
          icon: L.divIcon({
            className: "flex items-center justify-center",
            html: `<span class="${here.every((p) => p.wished) ? WISHED : VISITED}"></span>`,
            iconSize: [36, 36],
            popupAnchor: [0, -8],
          }),
        });
        marker.bindPopup(popup(here), { maxWidth: 200, autoPanPadding: [8, 8] }).addTo(map);
        if (here.some((p) => p.id === focus)) {
          map.setView([latitude, longitude], 16, { animate: false });
          marker.openPopup();
        }
      }
    })().catch(() => setFailed(true));
    return () => {
      gone = true;
      map?.remove();
    };
  }, [data, focus]);

  if (failed) return <p className="text-neutral-500">Não consegui abrir o mapa agora. Recarregue a página.</p>;
  return (
    <div className="flex flex-col gap-1">
      {/* Its own stacking context: Leaflet's layers would cover the sticky navigation. */}
      <div ref={box} role="region" aria-label="Mapa dos lugares" className="isolate h-[55dvh] max-h-96 min-h-64 w-full rounded-lg border border-neutral-200 bg-neutral-100" />
      <p className="flex flex-wrap items-center gap-x-4 text-xs text-neutral-600">
        <span className="flex items-center gap-1">
          <span aria-hidden className={VISITED} /> Visitado
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className={WISHED} /> Quero ir
        </span>
        <span className="hidden pointer-coarse:inline">Use dois dedos para mover o mapa.</span>
      </p>
    </div>
  );
}
