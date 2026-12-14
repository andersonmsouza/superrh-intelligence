"use client";

import { useId, useRef, type ReactNode } from "react";

import { Button } from "./form";

type Props = {
  /** Texto do botão que abre a confirmação. */
  children: ReactNode;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  variant?: "primary" | "secondary" | "danger";
  disabled?: boolean;
};

/**
 * Botão que pede confirmação antes de enviar o formulário em que está.
 * Usa <dialog> nativo (foco preso, Esc fecha, leitores de tela anunciam).
 * Nada é enviado sem o clique em confirmar.
 */
export function ConfirmButton({ children, title, description, confirmLabel, variant = "danger", disabled }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  return (
    <>
      <Button type="button" variant={variant} disabled={disabled} onClick={() => dialogRef.current?.showModal()}>
        {children}
      </Button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-lg border border-line bg-surface p-0 text-ink shadow-xl"
      >
        <div className="flex flex-col gap-3 p-5">
          <h2 id={titleId} className="text-lg font-bold">
            {title}
          </h2>
          <div id={descriptionId} className="text-sm text-ink-soft">
            {description}
          </div>
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" autoFocus onClick={() => dialogRef.current?.close()}>
              Cancelar
            </Button>
            <Button
              type="submit"
              variant={variant === "danger" ? "destructive" : variant}
              onClick={() => dialogRef.current?.close()}
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
