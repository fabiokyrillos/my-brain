"use client";

import { useEffect, useState } from "react";
import { boxOf, frameOf } from "@/lib/outline";
import { type Group, type RegionKind, groupOf } from "@/lib/regions";
import { Icon } from "./icons";

/** The two files of public/maps: their size, what comes before the code in a region's id, and their borders. */
const MAPS = {
  country: { file: "/maps/world.svg", width: 1009.6727, height: 665.96301, prefix: "", border: 0.6 },
  state: { file: "/maps/brazil.svg", width: 612.51611, height: 639.04297, prefix: "BR-", border: 1 },
};

const FILLS: Record<Group["colour"], string> = { 1: "fill-chart-1", 2: "fill-chart-2", 3: "fill-chart-3", 4: "fill-chart-4", 5: "fill-chart-5", 6: "fill-chart-6" };
const GROUNDS: Record<Group["colour"], string> = { 1: "bg-chart-1", 2: "bg-chart-2", 3: "bg-chart-3", 4: "bg-chart-4", 5: "bg-chart-5", 6: "bg-chart-6" };

/** The colour of a continent or of a region of Brazil, always beside its name. */
export const Swatch = ({ of, onInk = false }: { of: Group; onInk?: boolean }) => <span aria-hidden className={`inline-block size-3 shrink-0 rounded-tag ${onInk ? "ring-1 ring-on-night" : ""} ${GROUNDS[of.colour]}`} />;

/** The mark of what was visited, in the colour of its group, whose name stands over the list. */
export const Disc = ({ of }: { of: Group }) => (
  <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full ${GROUNDS[of.colour]} ${[1, 3, 5].includes(of.colour) ? "text-on-night" : "text-ink"}`}>
    <Icon name="check" size={18} stroke={3.2} />
  </span>
);

type Shape = { code: string; d: string };
/** Each file is read once for as long as the app is open. */
const read = new Map<RegionKind, Shape[]>();

async function shapesOf(kind: RegionKind) {
  const map = MAPS[kind];
  const response = await fetch(map.file);
  if (!response.ok) throw new Error("no map");
  const paths = [...new DOMParser().parseFromString(await response.text(), "image/svg+xml").querySelectorAll("path[id]")];
  const shapes = paths.map((p) => ({ code: p.id.slice(map.prefix.length), d: p.getAttribute("d") ?? "" }));
  read.set(kind, shapes);
  return shapes;
}

/**
 * The world or Brazil, with what was visited in the colour of its continent or region. `near`: the regions that the map
 * goes to; `box`: where it goes when there is none. `label`: its name; without one it is decoration. Its box has its size before the file comes.
 */
export function RegionMap({ kind, visited, near = [], box, label, onPress, className = "" }: { kind: RegionKind; visited: string[]; near?: string[]; box?: Group["box"]; label?: string; onPress?: (code: string) => void; className?: string }) {
  const map = MAPS[kind];
  const [shapes, setShapes] = useState<Shape[] | "failed" | null>(() => read.get(kind) ?? null);

  useEffect(() => {
    if (read.has(kind)) return;
    let gone = false;
    shapesOf(kind).then(
      (all) => gone || setShapes(all),
      () => gone || setShapes("failed"),
    );
    return () => {
      gone = true;
    };
  }, [kind]);

  const all = Array.isArray(shapes) ? shapes : [];
  const boxes = near.length > 0 ? all.filter((s) => near.includes(s.code)).map((s) => boxOf(s.d)) : box ? [box] : [];
  const { x, y, scale } = frameOf(boxes.filter((b) => b !== null), map.width, map.height);

  return (
    <>
      {shapes === "failed" && label ? <p className="text-meta text-muted">O mapa não carregou. A lista continua valendo.</p> : null}
      <svg viewBox={`0 0 ${map.width} ${map.height}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={`block h-auto w-full ${className}`}>
        <g className="stroke-control transition-[transform,stroke-width] duration-base" style={{ transform: `scale(${1 / scale}) translate(${-x}px, ${-y}px)`, strokeWidth: map.border * scale }}>
          {all.map((s) => {
            const group = visited.includes(s.code) ? groupOf(kind, s.code) : undefined;
            return <path key={s.code} d={s.d} data-code={s.code} onClick={onPress && (() => onPress(s.code))} className={`${onPress ? "cursor-pointer" : ""} ${group ? `${FILLS[group.colour]} stroke-card` : "fill-well"}`} />;
          })}
        </g>
      </svg>
    </>
  );
}
