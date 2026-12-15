import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/*
  Componentes de apresentação do painel (Fase 4). Sem estado e sem dados:
  recebem tudo por props, para servirem a qualquer perfil.
*/

const buttonVariants = {
  primary: "bg-tag text-tag-ink hover:brightness-95",
  secondary: "border border-line bg-paper text-ink hover:bg-line/40",
  danger: "border border-offer/50 bg-paper text-offer hover:bg-offer/10",
  // Confirmação final de uma ação destrutiva (dentro da janela de confirmação).
  destructive: "bg-offer text-paper hover:brightness-95",
} as const;

const buttonSizes = {
  md: "px-4 py-2.5",
  // Ações dentro de cartões, listas e cabeçalhos de seção.
  sm: "px-3 py-1.5",
} as const;

export type ButtonVariant = keyof typeof buttonVariants;
export type ButtonSize = keyof typeof buttonSizes;

/** Classes de botão, compartilhadas por <Button> e <ButtonLink> para os dois ficarem iguais. */
export function buttonClass({ variant = "secondary", size = "md" }: { variant?: ButtonVariant; size?: ButtonSize } = {}) {
  return `inline-flex items-center justify-center gap-1.5 rounded-md text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${buttonSizes[size]} ${buttonVariants[variant]}`;
}

/**
 * Link com aparência de botão, para ir a outra página. Continua sendo um link
 * (abre em nova aba, aparece como link para leitores de tela); só o visual muda.
 */
export function ButtonLink({
  variant = "secondary",
  size = "md",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <Link className={`${buttonClass({ variant, size })} ${className}`} {...props} />;
}

/** Título da página, com linha de contexto opcional acima e ações à direita. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <p className="text-sm font-semibold text-ink-soft">{eyebrow}</p> : null}
        <h1 className="font-display text-4xl leading-tight font-extrabold sm:text-5xl">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-ink-soft">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

/** Título de seção dentro de uma página. */
export function SectionHeading({ id, children, aside }: { id?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h2 id={id} className="text-xl font-bold">
        {children}
      </h2>
      {aside ? <div className="text-sm text-ink-soft">{aside}</div> : null}
    </div>
  );
}

/** Superfície com borda: agrupa um conteúdo. */
export function Card({ className = "", ...props }: ComponentProps<"div">) {
  return <div className={`rounded-lg border border-line bg-surface ${className}`} {...props} />;
}

type BadgeTone = "neutral" | "positive" | "negative" | "highlight";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "border-line bg-sunken text-ink-soft",
  positive: "border-fresh/30 bg-fresh/10 text-fresh",
  negative: "border-offer/30 bg-offer/10 text-offer",
  highlight: "border-tag bg-tag text-tag-ink",
};

/** Etiqueta curta de estado ou categoria. A cor nunca é a única informação: o texto diz o estado. */
export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 text-xs font-bold whitespace-nowrap ${badgeTones[tone]}`}
    >
      {children}
    </span>
  );
}

/** Número com rótulo. Só para dados reais: nunca exibir valores simulados (D-12). */
export function Stat({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  /** "positive" pinta o número de verde (ex.: há candidatos disponíveis). */
  tone?: "neutral" | "positive";
}) {
  return (
    <Card className="flex flex-col gap-1 p-4">
      <dt className="text-sm font-semibold text-ink-soft">{label}</dt>
      <dd className={`font-display text-4xl leading-none font-black tabular-nums ${tone === "positive" ? "text-fresh" : ""}`}>{value}</dd>
      {hint ? <dd className="text-xs text-ink-soft">{hint}</dd> : null}
    </Card>
  );
}

/** Estado vazio: explica por que não há nada e, quando houver, o que fazer. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-line bg-sunken/60 p-5">
      <div aria-hidden="true" className="barcode h-3 w-16 text-rail" />
      <p className="font-semibold">{title}</p>
      {children ? <div className="max-w-prose text-sm text-ink-soft">{children}</div> : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

/** Bloco cinza animado usado nos estados de carregamento. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-md bg-line/70 motion-reduce:animate-none ${className}`} />;
}

/** Esqueleto genérico de página: título + blocos. Anunciado como carregando. */
export function PageSkeleton({ blocks = 3 }: { blocks?: number }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-8">
      <span className="sr-only">Carregando…</span>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-10 w-72" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: blocks }, (_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
    </div>
  );
}

/** Aviso dentro da página (erro de carregamento, informação importante). */
export function Notice({ tone = "neutral", children }: { tone?: "neutral" | "negative"; children: ReactNode }) {
  return (
    <div
      role={tone === "negative" ? "alert" : undefined}
      className={
        tone === "negative"
          ? "rounded-md border border-offer/40 bg-offer/10 px-4 py-3 text-sm font-medium"
          : "rounded-md border border-line bg-tag-soft px-4 py-3 text-sm"
      }
    >
      {children}
    </div>
  );
}
