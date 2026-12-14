import { site } from "@/lib/site";

/** Marca do SuperRH: uma etiqueta de gôndola com o nome da plataforma (D-34). */
export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        aria-hidden="true"
        viewBox="0 0 32 32"
        className="size-8 shrink-0"
      >
        <path
          d="M6 4h20a2 2 0 0 1 2 2v14.6a2 2 0 0 1-.6 1.4l-7.4 7.4a2 2 0 0 1-1.4.6H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"
          className="fill-tag"
        />
        <circle cx="10" cy="10" r="2.2" className="fill-tag-ink" />
        <path d="M9 21h12" className="stroke-tag-ink" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M9 16h8" className="stroke-tag-ink" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      <span className="font-display text-xl leading-none font-extrabold tracking-tight">
        {site.shortName}
        <span className="sr-only"> Intelligence</span>
      </span>
    </span>
  );
}
