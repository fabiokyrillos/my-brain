import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ImportBatchProposal } from "./batch";
import { HouseholdImportBatchCard } from "./batch-card";

/**
 * Task 1.1 (ADR-209). What the owner sees before he decides: the database's
 * figures, the repeated lines left out, the lines waiting for a category, and
 * a running total of what is ticked. Every row below is invented.
 */
afterEach(cleanup);

const text = (value: string | null | undefined) => (value ?? "").replace(/ /g, " ");
const action = vi.fn(async () => ({ status: "idle" as const }));

const proposal: ImportBatchProposal = {
  id: "22222222-2222-4222-8222-222222222222",
  kind: "import_batch",
  file: { name: "dezembro.csv", sha256: "d".repeat(64), kind: "expense" },
  lines: [
    { i: 2, date: "2026-12-01", description: "Café", amount: 8, fileCategory: null, category: "Alimentação", basis: "exact",
      suggestion: null, type: "Despesa", origin: null, account: null, provider: null, duplicate: { date: "2026-12-01", description: "Café", amount: 8 } },
    { i: 3, date: "2026-12-02", description: "Uber", amount: 15.5, fileCategory: null, category: "Transporte", basis: "word",
      suggestion: null, type: "Despesa", origin: "Conta da Casa", account: null, provider: null, duplicate: null },
    { i: 4, date: "2026-12-04", description: "Loja Nova", amount: 30, fileCategory: "Inventada", category: null, basis: "unknown_file",
      suggestion: "Casa", type: "Despesa", origin: "Conta da Casa", account: null, provider: null, duplicate: null },
  ],
  rejected: [{ row: 9, reason: "not_positive" }],
  rejectedCount: 1,
  summary: {
    lines: 3, count: 1, total: 15.5, duplicates: { count: 1, total: 8 }, uncategorized: 1,
    by_category: [{ category: "Transporte", count: 1, total: 15.5 }],
  },
  vocabulary: { categories: ["Alimentação", "Casa", "Transporte"], origins: ["Conta da Casa"], accounts: [] },
  already: null,
};

function draw(outcome: Parameters<typeof HouseholdImportBatchCard>[0]["outcome"] = { state: "pending" }) {
  return render(<HouseholdImportBatchCard action={action} locale="pt-BR" messageId="m-1" outcome={outcome} proposal={proposal} />);
}

describe("HouseholdImportBatchCard", () => {
  it("shows the database's figures for the batch", () => {
    draw();
    const card = screen.getByRole("region", { name: "Importar despesas na Casa" });
    expect(text(card.textContent)).toContain("1 linha · R$ 15,50");
    expect(text(card.textContent)).toContain("Já existem na Casa1 linha · R$ 8,00");
    expect(text(card.textContent)).toContain("Linha 9: valor zero ou negativo (estorno fica de fora)");
  });

  it("starts with only the new, categorised lines ticked", () => {
    const { container } = draw();
    expect((container.querySelector('input[name="include"]') as HTMLInputElement).value).toBe("3");
    expect(text(screen.getByText(/^Selecionadas:/).textContent)).toBe("Selecionadas: 1 linha, R$ 15,50");
  });

  it("ticks a line when its category is chosen, and sends that choice", () => {
    const { container } = draw();
    fireEvent.change(screen.getByRole("combobox", { name: "Categoria: Loja Nova" }), { target: { value: "Casa" } });
    expect((container.querySelector('input[name="include"]') as HTMLInputElement).value).toBe("3,4");
    expect((container.querySelector('input[name="category-4"]') as HTMLInputElement).value).toBe("Casa");
    expect(text(screen.getByText(/^Selecionadas:/).textContent)).toBe("Selecionadas: 2 linhas, R$ 45,50");
  });

  it("will not confirm a ticked line with no category", () => {
    draw();
    const row = screen.getByText(/Loja Nova/).closest("label")!;
    fireEvent.click(row.querySelector("input")!);
    expect(text(screen.getByText(/^Selecionadas:/).textContent)).toContain("1 linha marcada está sem categoria.");
    expect(screen.getByRole("button", { name: "Lançar na Casa" })).toBeDisabled();
  });

  it("ticks a repeated line only when the owner does", () => {
    const { container } = draw();
    const row = screen.getAllByText(/01\/12\/2026 · Café/)[0]!.closest("label")!;
    fireEvent.click(row.querySelector("input")!);
    expect((container.querySelector('input[name="include"]') as HTMLInputElement).value).toBe("2,3");
  });

  it("once written, says what the database wrote and offers to undo the batch", () => {
    draw({ state: "applied", nextDue: null, by: null, undoable: true, batch: { count: 2, total: 23.5, skipped: 1 } });
    expect(text(screen.getByRole("status").textContent)).toBe("Gravado na Casa: 2 lançamentos, R$ 23,50. 1 linha repetida ficou de fora.");
    expect(screen.getByRole("button", { name: "Desfazer o lote" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lançar na Casa" })).toBeNull();
  });

  it("once undone or cancelled, has no button", () => {
    draw({ state: "undone" });
    expect(screen.queryByRole("button")).toBeNull();
    cleanup();
    draw({ state: "cancelled" });
    expect(screen.queryByRole("button")).toBeNull();
  });
});
