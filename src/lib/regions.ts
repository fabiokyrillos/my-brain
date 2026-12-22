/**
 * The continents, by the regions of the United Nations with the Americas split in two, and the regions of Brazil: how
 * "Onde já estivemos" groups and colours the countries and the states. No imports: the tests run it alone.
 */

export type RegionKind = "country" | "state";

/**
 * `within`: "4 países na Europa". `colour`: one of the six `map-` tokens of `globals.css`. `codes`: what it holds, ISO 3166.
 * `box`: left, top, right and bottom of a continent's mainland on `public/maps/world.svg`, where the map goes while nothing
 * of it was visited. A region of Brazil needs none: its states say where it is. `always`: the map goes there whatever was
 * visited, as some of its countries are at the other edge of the map.
 */
export type Group = { key: string; name: string; within: string; colour: 1 | 2 | 3 | 4 | 5 | 6; box?: [number, number, number, number]; always?: true; codes: string[] };

/** In the order of the chips and of the list. */
export const GROUPS: Record<RegionKind, Group[]> = {
  country: [
    { key: "america-do-sul", name: "América do Sul", within: "na América do Sul", colour: 2, box: [250, 428, 377, 652], codes: "AR BO BR CL CO EC GY PE PY SR UY VE".split(" ") },
    // Northern America, Central America and the Caribbean.
    { key: "america-do-norte", name: "América do Norte", within: "na América do Norte", colour: 1, box: [79, 110, 327, 443], codes: "AG BB BS BZ CA CR CU DM DO GD GT HN HT JM KN LC MX NI PA SV TT US VC".split(" ") },
    { key: "europa", name: "Europa", within: "na Europa", colour: 3, box: [406, 175, 600, 359], codes: "AD AL AT BA BE BG BY CH CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM UA VA".split(" ") },
    { key: "africa", name: "África", within: "na África", colour: 4, box: [426, 351, 619, 566], codes: "AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RW SC SD SL SN SO SS ST SZ TD TG TN TZ UG ZA ZM ZW".split(" ") },
    { key: "asia", name: "Ásia", within: "na Ásia", colour: 5, box: [547, 276, 884, 494], codes: "AE AF AM AZ BD BH BN BT CN CY GE ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR TW UZ VN YE".split(" ") },
    { key: "oceania", name: "Oceania", within: "na Oceania", colour: 6, box: [792, 467, 981, 613], always: true, codes: "AU FJ FM KI MH NR NZ PG PW SB TO TV VU WS".split(" ") },
  ],
  state: [
    { key: "nordeste", name: "Nordeste", within: "no Nordeste", colour: 4, codes: "AL BA CE MA PB PE PI RN SE".split(" ") },
    { key: "sudeste", name: "Sudeste", within: "no Sudeste", colour: 1, codes: "ES MG RJ SP".split(" ") },
    { key: "sul", name: "Sul", within: "no Sul", colour: 5, codes: "PR RS SC".split(" ") },
    { key: "centro-oeste", name: "Centro-Oeste", within: "no Centro-Oeste", colour: 6, codes: "DF GO MS MT".split(" ") },
    { key: "norte", name: "Norte", within: "no Norte", colour: 2, codes: "AC AM AP PA RO RR TO".split(" ") },
  ],
};

/** The group of a country or a state; undefined for a territory that the list of countries has not. */
export const groupOf = (kind: RegionKind, code: string) => GROUPS[kind].find((g) => g.codes.includes(code));
