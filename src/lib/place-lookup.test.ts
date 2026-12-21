// Pins from links, the check of what a search returns, and the gate of the geocoder, on invented data. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  type Found,
  type FromLink,
  addressOfReverse,
  checkFound,
  fillsOf,
  labelOfMapsLink,
  makeGate,
  nameInLabel,
  pinOfMapsLink,
  pinOfResults,
  readMapsLink,
  shortLink,
  streetQuery,
  whyFailed,
} from "./place-lookup.ts";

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

const SHORT = "https://maps.app.goo.gl/AbCdEf123456";
const FULL = "https://www.google.com/maps/place/Cantina+Exemplo/@-10.5,-20.25,17z/data=!4m6!8m2!3d-10.123!4d-20.456?entry=tts&g_ep=abc";

test("short links: only the two forms of Google Maps are opened", () => {
  for (const link of [SHORT, "https://goo.gl/maps/AbCdEf"]) assert.ok(shortLink(link), link);
  for (const link of [
    "https://goo.gl/AbCdEf",
    "https://goo.gl/mapsAbCdEf",
    "https://goo.gl/maps",
    "https://maps.app.goo.gl.example.com/AbCdEf",
    "https://example.com/maps.app.goo.gl/AbCdEf",
    "http://maps.app.goo.gl/AbCdEf",
    "https://maps.app.goo.gl:8443/AbCdEf",
    "https://user@maps.app.goo.gl/AbCdEf",
    "https://:secret@maps.app.goo.gl/AbCdEf",
    FULL,
    "",
    null,
  ]) {
    assert.equal(shortLink(link), null, String(link));
  }
});

/** A `fetch` that answers each request with the next Location, and remembers what was asked. */
function redirects(...locations: (string | number)[]) {
  const asked: string[] = [];
  const open = async (url: string, init: RequestInit) => {
    assert.equal(init.redirect, "manual");
    asked.push(url);
    const next = locations[asked.length - 1];
    return typeof next === "number" ? new Response(null, { status: next }) : new Response(null, { status: 302, headers: { location: next } });
  };
  return { asked, open };
}
const READ = { pin: pin(-10.123, -20.456), label: "Cantina Exemplo" };
const EMPTY = { pin: null, label: null };
const read = async (link: string | null, open: Parameters<typeof readMapsLink>[1], ms?: number) => {
  const { why, ...rest } = await readMapsLink(link, open, ms);
  return { rest, why };
};

test("a short link: one hop gives the pin and the label; a full link needs no request", async () => {
  const one = redirects(FULL);
  assert.deepEqual((await read(SHORT, one.open)).rest, READ);
  assert.deepEqual(one.asked, [SHORT]);
  const none = redirects();
  assert.deepEqual((await read(FULL, none.open)).rest, READ);
  assert.deepEqual((await read("https://example.test/x", none.open)).rest, EMPTY);
  assert.deepEqual((await read("https://goo.gl/AbCdEf", none.open)).rest, EMPTY);
  assert.deepEqual(none.asked, []);
  const label = redirects("https://www.google.com/maps/place/Cantina+Exemplo,+Rua+Exemplo/data=!4m2!3m1!1s0x0:0x1");
  assert.deepEqual((await read(SHORT, label.open)).rest, { pin: null, label: "Cantina Exemplo" });
});

test("a Location outside the list ends the reading, and nothing is asked of it", async () => {
  for (const to of ["https://example.com/maps/place/X/@1,2,3z", "http://www.google.com/maps/place/X/@1,2,3z", "https://www.google.com:444/maps/@1,2,3z", "https://consent.google.com/m", "https://127.0.0.1/maps", "//example.com/maps", "https://"]) {
    const { asked, open } = redirects(to, FULL);
    const { rest, why } = await read(SHORT, open);
    assert.deepEqual(rest, EMPTY, to);
    assert.deepEqual(asked, [SHORT], to);
    assert.ok(why && !why.includes("example"), why);
  }
});

test("a relative Location is resolved and checked", async () => {
  const again = redirects("/GhIjKl", FULL);
  assert.deepEqual((await read(SHORT, again.open)).rest, READ);
  assert.deepEqual(again.asked, [SHORT, "https://maps.app.goo.gl/GhIjKl"]);
  const out = redirects("/other", FULL);
  assert.deepEqual((await read("https://goo.gl/maps/AbCdEf", out.open)).rest, EMPTY);
  assert.equal(out.asked.length, 1);
});

test("three hops at most", async () => {
  const three = redirects("/2", "/3", FULL);
  assert.deepEqual((await read(SHORT, three.open)).rest, READ);
  const four = redirects("/2", "/3", "/4", FULL);
  assert.deepEqual((await read(SHORT, four.open)).rest, EMPTY);
  assert.equal(four.asked.length, 3);
});

test("a link that could not be opened now is told apart from one that leads nowhere", async () => {
  const slow = (_: string, init: RequestInit) =>
    new Promise<Response>((_, fail) => {
      const alive = setTimeout(() => fail(new Error("no signal")), 2000);
      init.signal?.addEventListener("abort", () => (clearTimeout(alive), fail(init.signal?.reason)));
    });
  assert.deepEqual(await read(SHORT, slow, 20), { rest: { ...EMPTY, failed: true }, why: "DOMException TimeoutError" });
  const down = async () => {
    throw new TypeError(`fetch failed ${SHORT}`);
  };
  assert.deepEqual(await read(SHORT, down), { rest: { ...EMPTY, failed: true }, why: "TypeError" });
  assert.deepEqual((await read(SHORT, redirects(503).open)).rest, { ...EMPTY, failed: true });
  assert.deepEqual(await read(SHORT, redirects(404).open), { rest: EMPTY, why: "status 404" });
});

test("the label of a full link", () => {
  const label = (segment: string) => labelOfMapsLink(`https://www.google.com/maps/place/${segment}/@-10.5,-20.25,17z`);
  assert.equal(label("Cantina+Exemplo"), "Cantina Exemplo");
  assert.equal(label("Caf%C3%A9+S%C3%A3o+Exemplo+%26+Cia"), "Café São Exemplo & Cia");
  assert.equal(label("Cantina+Exemplo,+Rua+Exemplo,+10"), "Cantina Exemplo");
  assert.equal(label("Cantina+Exemplo%2C+Rua+Exemplo"), "Cantina Exemplo");
  assert.equal(label("Cantina%0AExemplo"), "Cantina Exemplo");
  assert.equal(label("Bar+@+Exemplo"), "Bar @ Exemplo");
  assert.equal(label("x".repeat(120)), "x".repeat(120));
  // Too long, empty, broken, or a dropped pin, whose label is its coordinates.
  for (const none of ["x".repeat(121), "", "+", ",Rua", "%E0%A4%A", "-10.5,-20.25", "10%C2%B030'00.0%22S+20%C2%B015'00.0%22W"]) assert.equal(label(none), null, none);
  for (const none of ["https://www.google.com/maps/@-10.5,-20.25,17z", "https://www.google.com/maps/search/Cantina", "https://www.google.com/maps/place/@-10.5,-20.25,17z", "https://example.test/maps/place/Cantina", null]) {
    assert.equal(labelOfMapsLink(none), null, String(none));
  }
});

test("the address of a point, from the geocoder's reverse answer", () => {
  const address = { road: "Rua Exemplo", house_number: "10", suburb: "Bairro Exemplo", neighbourhood: "Outro", city: "Cidade Exemplo", state: "Estado", country: "País" };
  const all = { address: "Rua Exemplo, 10", neighborhood: "Bairro Exemplo", city: "Cidade Exemplo", state: "Estado", country: "País" };
  assert.deepEqual(addressOfReverse({ address }), all);
  assert.deepEqual(addressOfReverse({ address: { ...address, house_number: undefined } }), { ...all, address: "Rua Exemplo" });
  assert.equal(addressOfReverse({ address: { ...address, road: undefined } })?.address, null);
  assert.equal(addressOfReverse({ address: { ...address, city: undefined, town: "Vila Exemplo", village: "Outra" } })?.city, "Vila Exemplo");
  assert.equal(addressOfReverse({ address: { ...address, city: undefined, municipality: "Município" } })?.city, "Município");
  assert.equal(addressOfReverse({ address: { ...address, suburb: undefined } })?.neighborhood, "Outro");
  assert.equal(addressOfReverse({ address: { ...address, suburb: undefined, neighbourhood: 7, city_district: "Distrito" } })?.neighborhood, "Distrito");
  assert.equal(addressOfReverse({ address: { ...address, city: "x".repeat(81) } })?.city, null);
  for (const nothing of [null, "text", {}, { error: "Unable to geocode" }, { address: null }, { address: { country: "País" } }]) assert.equal(addressOfReverse(nothing), null);
});

test("the name in a label: without the street, the neighbourhood and the city of its point", () => {
  const at = { address: "Rua do Teste, 200", neighborhood: "Bairro Exemplo", city: "Cidade Exemplo", state: null, country: null };
  assert.equal(nameInLabel("Lugar Exemplo - Rua do Teste - Bairro Exemplo", at), "Lugar Exemplo");
  assert.equal(nameInLabel("Lugar Exemplo - RUA DO TÉSTE - bairro exemplo - Cidade Exemplo", at), "Lugar Exemplo");
  assert.equal(nameInLabel("Lugar Exemplo - Unidade Dois - Bairro Exemplo", at), "Lugar Exemplo - Unidade Dois");
  assert.equal(nameInLabel("Lugar Rua do Teste", at), "Lugar Rua do Teste", "only a whole part goes");
  assert.equal(nameInLabel("Lugar-Exemplo - Outra Rua", at), "Lugar-Exemplo - Outra Rua");
  assert.equal(nameInLabel("Bairro Exemplo - Cidade Exemplo", at), "Bairro Exemplo", "never left without a name");
});

test("the name in a label stays whole when the address of its point is not known", () => {
  const label = "Lugar Exemplo - Rua do Teste - Bairro Exemplo";
  assert.equal(nameInLabel(label, null), label);
  assert.equal(nameInLabel(label, { address: null, neighborhood: null, city: "Outra", state: null, country: null }), label);
  assert.equal(nameInLabel(null, null), null);
});

test("filling the form: what the person typed, the link, the search", () => {
  const now = { name: "", neighborhood: "", city: "", address: "", kind: "restaurant", cuisines: "", instagram_url: "", maps_url: SHORT };
  const link: FromLink = { outcome: "read", name: "Cantina Exemplo", address: "Rua do Link, 1", neighborhood: "Bairro do Link", city: "Cidade Exemplo", state: null, country: null };
  const found = { ...VALUES, kind: "cafe", neighborhood: "Bairro da Busca", city: "Cidade Exemplo" } as Found;
  const fromLink = (value: string) => ({ value, from: "link" });
  const fromSearch = (value: string) => ({ value, from: "search" });
  // No search result: the link's values stay.
  assert.deepEqual(fillsOf(now, link, null), {
    name: fromLink("Cantina Exemplo"),
    neighborhood: fromLink("Bairro do Link"),
    city: fromLink("Cidade Exemplo"),
    address: fromLink("Rua do Link, 1"),
  });
  // What was typed stays, whatever the link says.
  assert.deepEqual(fillsOf({ ...now, name: "Meu nome", neighborhood: "Digitado", address: "Rua Digitada" }, link, null), { city: fromLink("Cidade Exemplo") });
  // The search's address wins; a value both give is the link's; the pasted link is never replaced.
  const both = fillsOf(now, link, found);
  assert.deepEqual(both.address, fromSearch(" Rua  Exemplo, 10 "));
  assert.deepEqual(both.neighborhood, fromSearch("Bairro da Busca"));
  assert.deepEqual(both.city, fromLink("Cidade Exemplo"));
  assert.equal(both.maps_url, undefined);
  assert.deepEqual(fillsOf(now, link, { ...found, address: null }).address, fromLink("Rua do Link, 1"));
  // Without a link, today's rule.
  assert.deepEqual(fillsOf({ ...now, maps_url: "" }, null, found).maps_url, fromSearch(PLACE));
  assert.deepEqual(fillsOf({ ...now, maps_url: "", city: "Cidade Exemplo" }, null, found).city, undefined);
});

test("why a call failed, for the log: never the message", () => {
  class RateLimitError extends Error {}
  const secret = "Cantina Exemplo";
  assert.equal(whyFailed(new RateLimitError(secret)), "RateLimitError");
  assert.equal(whyFailed(Object.assign(new RateLimitError(secret), { status: 429, code: "insufficient_quota", type: "other" })), "RateLimitError 429 insufficient_quota");
  assert.equal(whyFailed(Object.assign(new Error(secret), { status: 400, code: null, type: "invalid_request_error" })), "Error 400 invalid_request_error");
  assert.equal(whyFailed(Object.assign(new Error(secret), { code: `not a code: ${secret}` })), "Error");
  assert.equal(whyFailed(new TypeError("fetch failed", { cause: { code: "ECONNREFUSED" } })), "TypeError ECONNREFUSED");
  assert.equal(whyFailed(secret), "unknown");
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

test("a short link that the search returned is dropped: opened, it would give a pin that the person did not choose", () => {
  assert.equal(check({ maps_url: SHORT })?.maps_url, null);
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
