import type { ComponentProps, ReactNode } from "react";

/** Estado devolvido pelas Server Actions de formulário. */
export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
  /** Erros por campo, exibidos abaixo de cada um. */
  fieldErrors?: Record<string, string[] | undefined>;
  /** Valores não sensíveis a repor nos campos após um erro (nunca senhas). */
  values?: Record<string, string>;
};

export const initialFormState: FormState = { status: "idle" };

const inputClass =
  "w-full rounded-md border border-line bg-paper px-3 py-2.5 text-base text-ink placeholder:text-ink-soft/70 aria-invalid:border-offer disabled:opacity-60";

type FieldProps = {
  label: ReactNode;
  name: string;
  hint?: ReactNode;
  errors?: string[];
  children?: ReactNode;
} & Omit<ComponentProps<"input">, "name">;

/** Campo de texto com rótulo, dica e erros ligados por aria-describedby. */
export function Field({ label, name, hint, errors, children, id, ...input }: FieldProps) {
  const inputId = id ?? name;
  const hintId = hint ? `${inputId}-dica` : undefined;
  const errorId = errors?.length ? `${inputId}-erro` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-semibold">
        {label}
      </label>
      {children ?? (
        <input
          id={inputId}
          name={name}
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
          className={inputClass}
          {...input}
        />
      )}
      {hint ? (
        <div id={hintId} className="text-sm text-ink-soft">
          {hint}
        </div>
      ) : null}
      <FieldErrors id={errorId} errors={errors} />
    </div>
  );
}

type SelectFieldProps = {
  label: ReactNode;
  name: string;
  errors?: string[];
  options: { value: string; label: string }[];
} & Omit<ComponentProps<"select">, "name">;

export function SelectField({ label, name, errors, options, id, ...select }: SelectFieldProps) {
  const selectId = id ?? name;
  const errorId = errors?.length ? `${selectId}-erro` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={selectId} className="text-sm font-semibold">
        {label}
      </label>
      <select
        id={selectId}
        name={name}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={errorId}
        className={inputClass}
        {...select}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <FieldErrors id={errorId} errors={errors} />
    </div>
  );
}

function FieldErrors({ id, errors }: { id?: string; errors?: string[] }) {
  if (!errors?.length) return null;
  return (
    <ul id={id} className="text-sm font-medium text-offer">
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}

/** Mensagem geral do formulário, anunciada por leitores de tela. */
export function FormMessage({ state }: { state: FormState }) {
  return (
    <div aria-live="polite" role="status">
      {state.message ? (
        <p
          className={
            state.status === "error"
              ? "rounded-md border border-offer/40 bg-offer/10 px-3 py-2 text-sm font-medium"
              : "flex items-start gap-2 rounded-md border border-fresh/40 bg-fresh/10 px-3 py-2 text-sm font-medium"
          }
        >
          {state.status === "success" ? (
            // Verde = deu certo (D-34). O ícone e o texto também dizem isso, não só a cor.
            <svg aria-hidden="true" viewBox="0 0 16 16" className="mt-0.5 size-4 shrink-0 fill-none stroke-fresh stroke-2">
              <path d="M3 8.5l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : null}
          {state.message}
        </p>
      ) : null}
    </div>
  );
}

type ButtonProps = ComponentProps<"button"> & { variant?: "primary" | "secondary" | "danger" | "destructive" };

export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  const variants = {
    primary: "bg-tag text-tag-ink hover:brightness-95",
    secondary: "border border-line bg-paper text-ink hover:bg-line/40",
    danger: "border border-offer/50 bg-paper text-offer hover:bg-offer/10",
    // Confirmação final de uma ação destrutiva (dentro da janela de confirmação).
    destructive: "bg-offer text-paper hover:brightness-95",
  } as const;
  return (
    <button
      className={`inline-flex items-center justify-center rounded-md px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
