// Every country of the hosted list has a continent and every state a region. Public ISO codes, no data. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { GROUPS, groupOf } from "./regions.ts";
import { named } from "./text.ts";
import { BRAZIL_STATES } from "./vocab.ts";

const COUNTRIES = `
AD,AE,AF,AG,AL,AM,AO,AR,AT,AU,AZ,BA,BB,BD,BE,BF,BG,BH,BI,BJ,BN,BO,BR,BS,BT,BW,BY,BZ
CA,CD,CF,CG,CH,CI,CL,CM,CN,CO,CR,CU,CV,CY,CZ,DE,DJ,DK,DM,DO,DZ,EC,EE,EG,ER,ES,ET,FI
FJ,FM,FR,GA,GB,GD,GE,GH,GM,GN,GQ,GR,GT,GW,GY,HN,HR,HT,HU,ID,IE,IL,IN,IQ,IR,IS,IT,JM
JO,JP,KE,KG,KH,KI,KM,KN,KP,KR,KW,KZ,LA,LB,LC,LI,LK,LR,LS,LT,LU,LV,LY,MA,MC,MD,ME,MG
MH,MK,ML,MM,MN,MR,MT,MU,MV,MW,MX,MY,MZ,NA,NE,NG,NI,NL,NO,NP,NR,NZ,OM,PA,PE,PG,PH,PK
PL,PS,PT,PW,PY,QA,RO,RS,RU,RW,SA,SB,SC,SD,SE,SG,SI,SK,SL,SM,SN,SO,SR,SS,ST,SV,SY,SZ
TD,TG,TH,TJ,TL,TM,TN,TO,TR,TT,TV,TW,TZ,UA,UG,US,UY,UZ,VA,VC,VE,VN,VU,WS,YE,ZA,ZM,ZW`
  .trim()
  .split(/[\n,]/);

const inOneGroup = (kind: "country" | "state", codes: string[]) => {
  assert.deepEqual(codes.filter((c) => !groupOf(kind, c)), []);
  // None in two groups, and none that the list does not have.
  assert.deepEqual(GROUPS[kind].flatMap((g) => g.codes).sort(), [...codes].sort());
};

test("every country of the list has one continent", () => inOneGroup("country", COUNTRIES));
test("every state has one region", () => inOneGroup("state", Object.keys(BRAZIL_STATES)));
test("every continent has a box of its own, inside the map of the world", () => {
  assert.equal(GROUPS.country.length, 6);
  for (const g of GROUPS.country) {
    assert.ok(g.box, g.key);
    const [left, top, right, bottom] = g.box;
    assert.ok(0 <= left && left < right && right <= 1009.6727 && 0 <= top && top < bottom && bottom <= 665.96301, g.key);
  }
});
test("only Oceania keeps its box whatever was visited", () => {
  assert.deepEqual(GROUPS.country.filter((g) => g.always).map((g) => g.key), ["oceania"]);
});
test("a country is found without its accents and in any case", () => {
  const list = ["África do Sul", "Coreia do Sul", "Japão"].map((name) => ({ name }));
  const found = (typed: string) => named(list, typed).map((x) => x.name);
  assert.deepEqual(found("africa"), ["África do Sul"]);
  assert.deepEqual(found(" JAPAO "), ["Japão"]);
  assert.deepEqual(found("sul"), ["África do Sul", "Coreia do Sul"]);
  assert.deepEqual(found("xyz"), []);
  assert.equal(found("").length, 3);
});
test("a territory outside the list has none", () => assert.equal(groupOf("country", "GL"), undefined));
