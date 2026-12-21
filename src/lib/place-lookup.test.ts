// Pins from links, the check of what a search returns, and the gate of the geocoder, on invented data. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkFound, makeGate, pinOfMapsLink, pinOfResults, streetQuery } from "./place-lookup.ts";

const PLACE = "https://www.google.com/maps/place/Lugar+Exemplo";
const pin = (latitude: number, longitude: number) => ({ latitude, longitude });

test("a full link: the place's own coordinates come before the map's centre", () => {
  assert.deepEqual(pinOfMapsLink(`${PLACE}/@-10.5,-20.25,17z`), pin(-10.5, -20.25));
  assert.deepEqual(pinOfMapsLink(`${PLACE}/data=!3m1!4b1!4m6!8m2!3d-10.123!4d20.456!16s`), pin(-10.123, 20.456));
  assert.deepEqual(pinOfMapsLink(`${PLACE}/@-10.5,-20.25,17z/data=!4m6!8m2!3d-10.123!4d-20.456`), pin(-10.123, -20.456));
  assert.deepEqual(pinOfMapsLink("https://maps.google.com.br/maps/@1,2,3z"), pin(1, 2));
});

test("no pin: a link without coordinates, a short one, another host, http, numbers off the Earth", () => {
  for (const link of [
    PLACE,
    "https://maps.app.goo.gl/AbCdEf123",
    "https://goo.gl/maps/AbCdEf",
    "https://maps.example.test/maps/@-10.5,-20.25,17z",
    "https://www.google.com.example.test/maps/@-10.5,-20.25,17z",
    "https://www.google.com/search/@-10.5,-20.25",
    "http://www.google.com/maps/@-10.5,-20.25,17z",
    "https://www.google.com/maps/@-95,-20.25,17z",
    "https://www.google.com/maps/@0,0,2z",
    "@-10.5,-20.25",
    "",
    null,
  ]) {
    assert.equal(pinOfMapsLink(link), null, String(link));
  }
});

const VALUES = {
  address: " Rua  Exemplo, 10 ",
  neighborhood: "Bairro Exemplo",
  city: "Cidade Exemplo",
  state: "Estado",
  country: "País",
  kind: "cafe",
  cuisines: ["confeitaria"],
  instagram_url: "https://instagram.com/lugar.exemplo/?hl=pt",
  maps_url: PLACE,
  sources: ["https://exemplo.test/lugar"],
};
const ANSWER = { found: true, ...VALUES };
const check = (change: Record<string, unknown> = {}) => checkFound({ ...ANSWER, ...change }, ["Confeitaria", "Japonesa"]);

test("what the search returned, cleaned; a cuisine takes the spelling in use", () => {
  assert.deepEqual(check(), {
    ...VALUES,
    address: "Rua Exemplo, 10",
    cuisines: ["Confeitaria"],
    instagram_url: "https://www.instagram.com/lugar.exemplo/",
  });
});

test("a value that fails is dropped, and only that value", () => {
  assert.equal(check({ kind: "hotel" })?.kind, null);
  assert.equal(check({ address: "x".repeat(201) })?.address, null);
  assert.equal(check({ neighborhood: "x".repeat(81) })?.neighborhood, null);
  assert.equal(check({ city: 7 })?.city, null);
  for (const url of ["http://instagram.com/lugar", "https://instagram.com.example.test/lugar", "https://example.test/lugar", "https://instagram.com/p/abc", "https://instagram.com/", "javascript:alert(1)", "@lugar"]) {
    assert.equal(check({ instagram_url: url })?.instagram_url, null, url);
  }
  for (const url of ["http://www.google.com/maps/place/X", "https://example.test/maps", "https://www.google.com/search?q=x", "https://user@www.google.com/maps/place/X"]) {
    assert.equal(check({ maps_url: url })?.maps_url, null, url);
  }
  assert.deepEqual(check({ cuisines: ["Um", "Dois", "um", "x".repeat(41), "Três", "Quatro"] })?.cuisines, ["Um", "Dois", "Três"]);
  assert.deepEqual(check({ cuisines: "Um" })?.cuisines, []);
  assert.deepEqual(check({ sources: ["http://exemplo.test/", "https://exemplo.test/a", "https://exemplo.test/a", "javascript:alert(1)", null] })?.sources, ["https://exemplo.test/a"]);
});

test("the model's coordinates never reach a pin", () => {
  const link = check({ maps_url: `${PLACE}/@-10.5,-20.25,17z/data=!8m2!3d-10.1!4d-20.4` })?.maps_url;
  assert.equal(link, PLACE);
  assert.equal(pinOfMapsLink(link ?? null), null);
});

test("not found, or nothing to use", () => {
  assert.equal(check({ found: false }), null);
  assert.equal(check({ found: "true" }), null);
  assert.equal(check({ address: null, instagram_url: null, maps_url: null, cuisines: [] }), null);
  for (const answer of [null, "text", [], {}]) assert.equal(checkFound(answer, []), null);
});

test("the street as the geocoder asks for it", () => {
  assert.equal(streetQuery("Rua Exemplo, 200 - Loja 3"), "200 Rua Exemplo");
  assert.equal(streetQuery("Rua 15 de Exemplo, nº 20B, sala 4"), "20B Rua 15 de Exemplo");
  assert.equal(streetQuery("Praça Exemplo, s/n"), "Praça Exemplo");
  assert.equal(streetQuery("Rua Um-Dois"), "Rua Um-Dois");
});

test("the geocoder's results: never a whole city, the neighbourhood given first", () => {
  const at = (lat: string, place_rank: number, display_name: string) => ({ lat, lon: "2", place_rank, display_name });
  const [city, street, house, other] = [at("1", 16, "Cidade"), at("3", 26, "Rua, Centro"), at("4", 30, "10, Rua, Centro"), at("5", 30, "10, Rua, Água Fria")];
  assert.equal(pinOfResults([city], null), null);
  assert.deepEqual(pinOfResults([city, street], "Centro"), { pin: pin(3, 2), exact: false });
  assert.deepEqual(pinOfResults([house], "Outro"), { pin: pin(4, 2), exact: true });
  assert.deepEqual(pinOfResults([house, other], "agua fria"), { pin: pin(5, 2), exact: true });
  assert.deepEqual(pinOfResults([house, other], "Outro"), { pin: pin(4, 2), exact: false });
  for (const nothing of [[], null, { error: "x" }, [{ lat: "abc", lon: "2", place_rank: 30 }]]) assert.equal(pinOfResults(nothing, null), null);
});

test("the gate keeps calls apart, whoever asks, also after a failure", async () => {
  let clock = 5000;
  const starts: number[] = [];
  const gate = makeGate(1000, () => clock, async (ms) => void (clock += ms));
  const call = (takes: number, fails = false) =>
    gate(async () => {
      starts.push(clock);
      clock += takes;
      if (fails) throw new Error("x");
      return takes;
    });
  const results = await Promise.allSettled([call(10), call(300, true), call(2500), call(0)]);
  assert.deepEqual(results.map((r) => r.status), ["fulfilled", "rejected", "fulfilled", "fulfilled"]);
  assert.deepEqual(starts, [5000, 6000, 7000, 9500]);
  clock += 4000;
  await call(0);
  assert.equal(starts[4], 13500);
});

test("the gate with the real clock: a timer that wakes early still waits", async () => {
  const starts: number[] = [];
  const gate = makeGate(60);
  await Promise.all([1, 2, 3].map(() => gate(async () => void starts.push(performance.now()))));
  assert.ok(starts[1] - starts[0] >= 60 && starts[2] - starts[1] >= 60, starts.join(" "));
});
