"use client";

import { useSearchParams } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { NameToCome } from "@/components/loading";
import { PageHead, RootButtons } from "@/components/page-head";
import { PhotoHead } from "@/components/photo-head";
import { useMemberName } from "@/components/shell";
import { TopBar } from "@/components/top-bar";
import { hasOwnHead } from "@/lib/areas";
import { TRIPS, partOfTrips } from "@/lib/trip-address";
import { TripTabs, UsTabs } from "./views";

/**
 * The heads of the pages whose name depends on who is signed in or on the address, for what they show while they are on
 * their way or when they fail. A name that only the page knows is `unnamed`, never another one that then changes.
 */
export function AccountHead({ unnamed = <NameToCome /> }: { unnamed?: React.ReactNode }) {
  return <PageHead title={useMemberName() ?? unnamed} back={<BackLink href="/">Hoje</BackLink>} />;
}

/** The bars of Hoje, which has its head in its grid. */
export const TodayBar = () => <TopBar titled name="Hoje" root />;

/** The head of Hoje: the day and "Olá, …", with, for a screen reader, what there is for today. While the page is on its way the day keeps its room, so that nothing moves when it comes. */
export function TodayHead({ day = "\u00a0", name, children }: { day?: string; name?: string; children?: React.ReactNode }) {
  const known = useMemberName();
  const who = name ?? known;
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="min-w-min flex-1 basis-40">
        <p className="text-muted phone:-mt-1">{day}</p>
        <h1 className="text-title-1 wrap-break-word">{who ? `Olá, ${who}` : <NameToCome />}</h1>
        {children ? <p className="sr-only">{children}</p> : null}
      </div>
      <RootButtons />
    </header>
  );
}

/** Nós and its tabs; or a trip, with its own; or "Onde já estivemos", or "Custos"; or a city or a tip opened from a trip. A city, a tip or a place has its own name in the place of both. */
export function UsHead({ unnamed = <NameToCome /> }: { unnamed?: React.ReactNode }) {
  const params = useSearchParams();
  const has = (name: string) => Boolean(params.get(name)?.trim());
  const trips = !["lugares", "retrospectiva"].includes(params.get("ver") ?? "");
  if (trips && has("viagem")) {
    const back = <BackLink href={TRIPS}>Viagens</BackLink>;
    // Only "Resumo" has the photo of the trip.
    const whole = !["roteiro", "checklist", "custos"].includes(params.get("aba")?.trim() ?? "");
    return (
      <>
        {whole ? <PhotoHead title={unnamed} back={back} photo={null} stand={null} lines={["\u00a0"]} /> : <PageHead title={unnamed} back={back} trailing />}
        <TripTabs />
      </>
    );
  }
  const ofPhoto = (href: string) => <PhotoHead title={unnamed} back={<BackLink href={href}>Voltar</BackLink>} photo={null} stand={null} lines={["\u00a0"]} />;
  if (trips && has("parada") && has("dica")) return <PageHead title={unnamed} back={<BackLink href={TRIPS}>Viagens</BackLink>} />;
  if (trips && has("parada") && has("cidade")) return ofPhoto(TRIPS);
  if (trips && params.get("lista") === "paises") return <PageHead title="Onde já estivemos" back={<BackLink href={partOfTrips("mapa")}>Viagens</BackLink>} />;
  if (params.get("lista") === "cidades" && params.get("fotos") === "1" && !["cidade", "dica", "viagem"].some(has)) return <PageHead title="Fotos das cidades" back={<BackLink href="/nos?ver=viagens&lista=cidades">Todas as cidades</BackLink>} />;
  if (hasOwnHead((name) => params.get(name)?.trim() ?? "")) return <PageHead title="Custos" back={<BackLink href={TRIPS}>Viagens</BackLink>} />;
  if (has("lugar") || (has("cidade") && !has("dica"))) return ofPhoto(has("lugar") ? "/nos?ver=lugares" : "/nos?ver=viagens&lista=cidades");
  if (has("dica")) return <PageHead title={unnamed} back={<BackLink href="/nos?ver=viagens&lista=cidades">Voltar</BackLink>} trailing />;
  return (
    <>
      <PageHead title="Nós" root />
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
        <PageHead title="Registros" back={<BackLink phone href="/mais">Conta e mais</BackLink>} />
      </div>
      {one ? (
        <div className="contents wide:hidden">
          <PageHead title={one} back={<BackLink href="/registros">Registros</BackLink>} trailing={Boolean(params.get("id"))} />
        </div>
      ) : null}
    </>
  );
}
