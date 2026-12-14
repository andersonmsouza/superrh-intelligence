"use client";

import { useId, useState, type ReactNode } from "react";

/**
 * Menu recolhível das telas pequenas. O conteúdo (links, usuário, Sair) vem
 * pronto do servidor; aqui só se abre e fecha. Fecha ao escolher um link e com Esc.
 */
export function MobileMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-1.5 text-sm font-semibold"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4">
          {open ? (
            <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          ) : (
            <path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          )}
        </svg>
        Menu
      </button>
      <div
        id={panelId}
        hidden={!open}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) setOpen(false);
        }}
        className="absolute inset-x-0 top-full z-20 border-b border-line bg-surface px-4 py-4 shadow-lg"
      >
        {children}
      </div>
    </div>
  );
}
