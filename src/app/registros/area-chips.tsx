"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { button, chipLine, pill } from "@/components/button";
import { useCloseSheet } from "@/components/dialog";
import { LinkPending } from "@/components/link-pending";
import { onItsWay } from "@/components/over";
import { Opener } from "@/components/sheet";
import { type Tab, useInView } from "@/components/tabs";
import { COMPUTER } from "@/lib/computer";

type Chip = Tab & { count?: number };
/** The room between two of them, and before the number of one. */
const GAP = 8;

/**
 * The areas of the list of records: one line, that scrolls sideways on a phone, where they have no number. On a computer
 * each has its own when all of them fit so; when not even their names do, the last ones are behind "Mais", but never the
 * one in use.
 */
export function AreaChips({ chips }: { chips: Chip[] }) {
  const line = useInView(chips);
  const more = useRef<HTMLDivElement>(null);
  /** As wide as each is, with its number and without it: measured while all of them are there. */
  const sizes = useRef<{ whole: number; name: number }[]>([]);
  const [fit, setFit] = useState<{ of: string; counts: boolean; shown: Set<string> } | null>(null);
  const of = chips.map((c) => `${c.label} ${c.count ?? ""} ${c.active}`).join();
  const known = fit?.of === of ? fit : null;

  const measure = () => {
    const room = line.current?.parentElement?.clientWidth;
    if (!room || !matchMedia(COMPUTER).matches) return;
    const total = (one: "whole" | "name") => sizes.current.reduce((sum, w) => sum + w[one] + GAP, -GAP);
    const all = new Set(chips.map((c) => c.label));
    if (total("whole") <= room) return setFit({ of, counts: true, shown: all });
    if (total("name") <= room) return setFit({ of, counts: false, shown: all });
    let left = room - (more.current?.offsetWidth ?? 0) - GAP;
    const shown = new Set<string>();
    const take = (i: number) => {
      left -= sizes.current[i].name + GAP;
      if (left < -GAP) return false;
      shown.add(chips[i].label);
      return true;
    };
    const active = Math.max(chips.findIndex((c) => c.active), 0);
    take(active);
    for (let i = 0; i < chips.length; i++) if (i !== active && !take(i)) break;
    setFit({ of, counts: false, shown });
  };

  useLayoutEffect(() => {
    if (known) return;
    sizes.current = [...(line.current?.children ?? [])].map((chip) => {
      const number = chip.querySelector<HTMLElement>("[data-count]")?.offsetWidth ?? 0;
      const whole = (chip as HTMLElement).offsetWidth;
      return { whole, name: number ? whole - number - GAP : whole };
    });
    measure();
    // Only when they are others.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [of, known === null]);

  useEffect(() => {
    const box = line.current?.parentElement;
    if (!box) return;
    const size = new ResizeObserver(measure);
    size.observe(box);
    return () => size.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [of]);

  const over = known ? chips.filter((c) => !known.shown.has(c.label)) : [];
  return (
    <div className="relative flex min-w-0 items-center gap-2">
      <nav ref={line} aria-label="Áreas" className={`${chipLine} phone:min-w-0 phone:flex-1 desk:mx-0 desk:min-w-0 desk:flex-wrap desk:overflow-hidden desk:px-0 ${known ? "" : "desk:max-h-[calc(var(--spacing-control)+0.5rem)]"}`}>
        {chips.map((c) => (
          <Link key={c.label} href={c.href} prefetch={false} scroll={false} aria-current={c.active ? "true" : undefined} className={`${pill(c.active)} gap-2 whitespace-nowrap outline-offset-0! ${over.includes(c) ? "desk:hidden" : ""}`}>
            {c.label}
            {c.count && known?.counts !== false ? (
              <span data-count className={`phone:hidden ${c.active ? "" : "text-muted"}`}>
                {c.count}
              </span>
            ) : null}
            <LinkPending />
          </Link>
        ))}
      </nav>
      <div ref={more} className={`shrink-0 phone:hidden ${over.length > 0 ? "" : "invisible absolute"}`}>
        <Opener menu look="tonal" label="Mais" title="Mais áreas">
          <div className="flex flex-wrap gap-2">
            {over.map((c) => (
              <Behind key={c.label} chip={c} />
            ))}
          </div>
        </Opener>
      </div>
    </div>
  );
}

/** One of those behind "Mais": the list changes under the sheet, which goes. */
function Behind({ chip }: { chip: Chip }) {
  const router = useRouter();
  const close = useCloseSheet();
  return (
    <button
      type="button"
      onClick={() => {
        onItsWay();
        close();
        router.push(chip.href, { scroll: false });
      }}
      className={button.secondary}
    >
      {chip.label}
    </button>
  );
}
