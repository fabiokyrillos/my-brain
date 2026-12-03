import { describe, it, expect } from "vitest";
import { parseDate, parseAmount, detectType, buildColumnMap, parseCSV } from "./csv";

describe("parseDate", () => {
  it("parses ISO dates unchanged", () => {
    expect(parseDate("2026-07-05")).toEqual({ iso: "2026-07-05", ambiguous: false });
  });

  it("rejects an invalid ISO calendar date", () => {
    expect(parseDate("2026-02-30").iso).toBeNull();
  });

  it("resolves unambiguous DD/MM when the day component is > 12", () => {
    // 25 can only be a day -> 25 July 2026
    expect(parseDate("25/07/2026")).toEqual({ iso: "2026-07-25", ambiguous: false });
  });

  it("resolves unambiguous MM/DD when the second component is > 12", () => {
    // second slot 25 can only be a day -> reinterpreted as day/month reversed
    expect(parseDate("07/25/2026")).toEqual({ iso: "2026-07-25", ambiguous: false });
  });

  it("rejects a date where both components are impossibly > 12", () => {
    expect(parseDate("13/13/2026").iso).toBeNull();
  });

  it("flags genuinely ambiguous dates and resolves per the DD/MM preference", () => {
    // this is the bug scenario from production: 07/05 read as DD/MM must mean 7-May
    const result = parseDate("07/05/2026", "DD/MM");
    expect(result.ambiguous).toBe(true);
    expect(result.iso).toBe("2026-05-07");
  });

  it("flags genuinely ambiguous dates and resolves per the MM/DD preference", () => {
    // same raw string, opposite explicit preference must give the opposite date
    const result = parseDate("07/05/2026", "MM/DD");
    expect(result.ambiguous).toBe(true);
    expect(result.iso).toBe("2026-07-05");
  });

  it("does not flag a date as ambiguous when day and month are equal", () => {
    const result = parseDate("05/05/2026", "DD/MM");
    expect(result.ambiguous).toBe(false);
    expect(result.iso).toBe("2026-05-05");
  });

  it("reproduces the user-reported case: 05/07 intended as 5-Jul under DD/MM", () => {
    const result = parseDate("05/07/2026", "DD/MM");
    expect(result.iso).toBe("2026-07-05");
  });

  it("expands 2-digit years to 20YY", () => {
    expect(parseDate("05/07/26", "DD/MM").iso).toBe("2026-07-05");
  });

  it("accepts single-digit day/month without leading zeros", () => {
    expect(parseDate("5/7/2026", "DD/MM").iso).toBe("2026-07-05");
  });

  it("rejects a date with no year component", () => {
    expect(parseDate("05/07").iso).toBeNull();
  });

  it("rejects empty or garbage input", () => {
    expect(parseDate("").iso).toBeNull();
    expect(parseDate("not a date").iso).toBeNull();
  });

  it("strips a BOM and surrounding whitespace before parsing", () => {
    const withBom = String.fromCharCode(0xfeff) + " 2026-07-05 ";
    expect(parseDate(withBom).iso).toBe("2026-07-05");
  });
});

describe("parseAmount", () => {
  it("parses pt-BR formatted amounts (dot thousands, comma decimal)", () => {
    expect(parseAmount("1.234,56")).toBeCloseTo(1234.56);
  });

  it("parses plain decimal amounts", () => {
    expect(parseAmount("250.00")).toBeCloseTo(250);
  });

  it("moves a trailing minus sign to the front", () => {
    expect(parseAmount("100,00-")).toBeCloseTo(-100);
  });

  it("returns NaN for empty input", () => {
    expect(Number.isNaN(parseAmount(""))).toBe(true);
  });
});

describe("detectType", () => {
  it("detects expense headers via Origem", () => {
    expect(detectType(["Data", "Descrição", "Categoria", "Origem", "Valor", "Tipo"])).toBe("expense");
  });

  it("detects income headers via Conta/Fornecedor", () => {
    expect(detectType(["Data", "Conta", "Fornecedor", "Descrição", "Categoria", "Valor"])).toBe("income");
  });

  it("returns unknown for unrecognized headers", () => {
    expect(detectType(["Foo", "Bar"])).toBe("unknown");
  });
});

describe("buildColumnMap", () => {
  it("maps required Data/Valor columns and returns null when missing", () => {
    expect(buildColumnMap(["Foo", "Bar"])).toBeNull();
    const map = buildColumnMap(["Data", "Descrição", "Categoria", "Origem", "Valor", "Tipo"]);
    expect(map).not.toBeNull();
    expect(map?.data).toBe(0);
    expect(map?.valor).toBe(4);
  });
});

describe("parseCSV", () => {
  it("splits lines and fields, respecting quoted commas", () => {
    const rows = parseCSV('Data,Valor\n15/01/2024,"1.234,56"');
    expect(rows).toEqual([
      ["Data", "Valor"],
      ["15/01/2024", "1.234,56"],
    ]);
  });

  it("drops blank lines", () => {
    const rows = parseCSV("a,b\n\nc,d\n");
    expect(rows).toEqual([["a", "b"], ["c", "d"]]);
  });
});
