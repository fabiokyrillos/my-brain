"use client";

import { useSearchParams } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { NameToCome } from "@/components/loading";
import { PageHead } from "@/components/page-head";
import { useMemberName } from "@/components/shell";
import { tripsHref } from "@/lib/trip-address";
import { TripTabs, UsTabs } from "./views";

/**
 * The heads of the pages whose name depends on who is signed in or on the address, for what they show while they are on
 * their way or when they fail. A name that only the page knows is `unnamed`, never another one that then changes.
 */
export function AccountHead({ unnamed = <NameToCome /> }: { unnamed?: React.ReactNode }) {
  return <PageHead title={useMemberName() ?? unnamed} back={<BackLink href="/">Hoje</BackLink>} />;
}

/** "Olá, …", under the room of the date. */
export function TodayHead() {
  const name = useMemberName();
  return (
    <div className="flex flex-col">
      <p aria-hidden className="text-muted">
        &nbsp;
      </p>
      <PageHead root title={<span className="text-display wrap-break-word">{name ? `Olá, ${name}` : <NameToCome />}</span>} />
    </div>
  );
}

/** Nós and its tabs; or a trip, with its own; or "Onde já estivemos"; or a city or a tip opened from a trip. */
export function UsHead({ unnamed = <NameToCome /> }: { unnamed?: React.ReactNode }) {
  const params = useSearchParams();
  const has = (name: string) => Boolean(params.get(name)?.trim());
  const trips = !["lugares", "retrospectiva"].includes(params.get("ver") ?? "");
  if (trips && has("viagem")) {
    return (
      <>
        <PageHead title={unnamed} back={<BackLink href="/nos?ver=viagens">Viagens</BackLink>} />
        <TripTabs />
      </>
    );
  }
  if (trips && has("parada") && (has("cidade") || has("dica"))) return <PageHead title={unnamed} back={<BackLink href="/nos?ver=viagens">Viagens</BackLink>} />;
  if (trips && params.get("lista") === "paises") return <PageHead title="Onde já estivemos" back={<BackLink href={tripsHref("mapa")}>Viagens</BackLink>} />;
  return (
    <>
      <PageHead title="Nós" root={!["lugar", "viagem", "cidade", "dica"].some(has)} />
      <UsTabs />
    </>
  );
}

/** The list; where there is no room for both, the record that is open or the form of a new one is the page. */
export function EntriesHead({ unnamed = <NameToCome /> }: { unnamed?: React.ReactNode }) {
  const params = useSearchParams();
  const one = params.get("id") ? unnamed : params.get("novo") ? "Novo registro" : null;
  return (
    <>
      <div className={one ? "narrow:hidden" : "contents"}>
        <PageHead title="Registros" back={<BackLink href="/mais" className="lg:hidden">Conta e mais</BackLink>} />
      </div>
      {one ? (
        <div className="wide:hidden">
          <PageHead title={one} back={<BackLink href="/registros">Registros</BackLink>} />
        </div>
      ) : null}
    </>
  );
}
