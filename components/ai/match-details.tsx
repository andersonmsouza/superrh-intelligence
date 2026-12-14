import { Badge } from "@/components/ui";
import { situationLabels, situationTone, sourceLabels, type MatchResult, type Requirement } from "@/lib/ai/rules";

import { ScoreBadge } from "./score";

function Requirements({ title, items }: { title: string; items: Requirement[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="font-bold">{title}</h3>
      <ul className="mt-2 flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.requisito} className="rounded-md border border-line p-3">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              {item.requisito} <Badge tone={situationTone[item.situacao]}>{situationLabels[item.situacao]}</Badge>
            </p>
            {item.evidencia ? <p className="mt-1 text-sm text-ink-soft">{item.evidencia}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bullets({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="font-bold">{title}</h3>
      <ul className="mt-1 list-disc pl-5 text-sm">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

/** Resultado da comparação candidato × vaga (7.13 a 7.15). */
export function MatchDetails({ result, compact = false }: { result: MatchResult; compact?: boolean }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold text-ink-soft">Compatibilidade</span>
        <ScoreBadge score={result.score} ceiling={result.teto_aplicado} />
        {result.teto_aplicado ? (
          <span className="text-sm text-ink-soft">
            Sem o teto seria {result.score_sem_teto.toLocaleString("pt-BR")}. Não atendido:{" "}
            {result.requisitos_obrigatorios_nao_atendidos.join("; ")}.
          </span>
        ) : null}
      </div>
      {result.justificativa ? <p>{result.justificativa}</p> : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <caption className="sr-only">Avaliação por critério</caption>
          <thead className="text-ink-soft">
            <tr className="border-b border-line">
              <th scope="col" className="py-2 pr-3 font-semibold">Critério</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Peso</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Nota</th>
              {compact ? null : <th scope="col" className="py-2 font-semibold">Justificativa</th>}
            </tr>
          </thead>
          <tbody>
            {result.criterios.map((criterion) => (
              <tr key={criterion.criterio} className="border-b border-line align-top last:border-0">
                <th scope="row" className="py-2 pr-3 font-semibold">{criterion.nome}</th>
                <td className="py-2 pr-3 tabular-nums">{criterion.incluido ? criterion.peso : "—"}</td>
                <td className="py-2 pr-3 tabular-nums">{criterion.incluido ? criterion.nota : "Fora da conta"}</td>
                {compact ? null : (
                  <td className="py-2 text-ink-soft">
                    {criterion.justificativa}
                    <span className="block text-xs">{criterion.origem === "codigo" ? "Calculado pelo sistema" : "Avaliado pela IA"}</span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Requirements title="Requisitos obrigatórios" items={result.requisitos_obrigatorios} />
        <Requirements title="Requisitos desejáveis" items={result.requisitos_desejaveis} />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Bullets title="Pontos fortes" items={result.pontos_fortes} />
        <Bullets title="Pontos a confirmar na entrevista" items={result.pontos_a_confirmar} />
        <Bullets title="Informações ausentes" items={result.informacoes_ausentes} />
      </div>
      {result.fonte ? <p className="text-xs text-ink-soft">Comparado com {sourceLabels[result.fonte]}.</p> : null}
    </div>
  );
}
