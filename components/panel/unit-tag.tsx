/** Identificação da unidade no formato de etiqueta de gôndola: código grande e nome. */
export function UnitTag({
  code,
  name,
  location,
  size = "md",
}: {
  code: string;
  name: string;
  location?: string | null;
  size?: "md" | "lg";
}) {
  const large = size === "lg";
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className={`flex shrink-0 flex-col items-center justify-center rounded-md bg-tag font-display leading-none font-black text-tag-ink tabular-nums shadow-[0_2px_0_rgb(0_0_0/0.12)] ${
          large ? "size-20 text-5xl" : "size-14 text-3xl"
        }`}
      >
        {code}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold tracking-wide text-ink-soft uppercase">Unidade {code}</p>
        <p className={`font-bold leading-tight ${large ? "text-2xl" : "text-lg"}`}>{name}</p>
        {location ? <p className="text-sm text-ink-soft">{location}</p> : null}
      </div>
    </div>
  );
}
