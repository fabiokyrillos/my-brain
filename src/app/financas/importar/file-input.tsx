"use client";

/**
 * The control that chooses the file of a statement, in the words and the look of its label (`children`, `className`). The
 * same file chosen again is read again. `hold`: asked before the browser opens its own window, and it does not when it
 * answers true. While one is read (`busy`) no other is chosen, and the control keeps the focus. `start`: it takes it when it comes.
 */
export function FileInput({ onFile, busy, refused = false, describedBy, start = false, hold, className, children }: { onFile: (file: File) => void; busy: boolean; refused?: boolean; describedBy?: string; start?: boolean; hold?: (input: HTMLInputElement) => boolean; className: string; children: React.ReactNode }) {
  return (
    <label className={`relative cursor-pointer ${className}`}>
      <input
        type="file"
        name="file"
        accept=".csv,text/csv"
        aria-label="Arquivo da fatura (.csv)"
        aria-invalid={refused || undefined}
        aria-describedby={describedBy}
        aria-disabled={busy || undefined}
        aria-busy={busy || undefined}
        data-start={start ? "" : undefined}
        onClick={(e) => {
          if (busy || hold?.(e.currentTarget)) e.preventDefault();
        }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
        className="sr-only"
      />
      {children}
    </label>
  );
}
