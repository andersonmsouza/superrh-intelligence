import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Badge, Card, Notice, PageHeader, PageSkeleton, SectionHeading } from "@/components/ui";
import { requireRole } from "@/lib/auth/dal";
import { listUnits } from "@/lib/panel/queries";
import { listStagesForAdmin, type StageAdminRow } from "@/lib/recruitment/queries";
import { outcomeLabels, outcomeTone } from "@/lib/recruitment/rules";

import { NewStageForm, StageForm } from "./stage-forms";

export const metadata: Metadata = { title: "Etapas do funil" };

export default function StagesPage() {
  return (
    <Suspense fallback={<PageSkeleton blocks={3} />}>
      <Stages />
    </Suspense>
  );
}

/** Etapas do funil (D-23, D-56): admin geral e responsável da unidade (aqui e no RLS). */
async function Stages() {
  const profile = await requireRole("admin_geral", "admin_unidade");
  const isGeneral = profile.role === "admin_geral";
  const [{ rows, failed }, { units }] = await Promise.all([listStagesForAdmin(), isGeneral ? listUnits() : Promise.resolve({ units: [] })]);
  const globals = rows.filter((row) => !row.unit);
  const extras = rows.filter((row) => row.unit);
  const byUnit = new Map<string, StageAdminRow[]>();
  for (const row of extras) {
    const key = `${row.unit!.code} · ${row.unit!.name}`;
    byUnit.set(key, [...(byUnit.get(key) ?? []), row]);
  }

  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm">
        <Link href="/painel/vagas" className="font-semibold underline underline-offset-4">
          ← Vagas
        </Link>
      </p>
      <PageHeader
        title="Etapas do funil"
        description="As etapas padrão valem para toda a rede; cada unidade pode acrescentar as suas. Etapas não são apagadas, só desativadas, para não perder o histórico."
      />
      {failed ? <Notice tone="negative">Não foi possível carregar as etapas. Recarregue a página.</Notice> : null}

      <div className="grid items-start gap-8 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <section aria-labelledby="nova-etapa-titulo" className="xl:sticky xl:top-6">
          <Card className="p-5">
            <h2 id="nova-etapa-titulo" className="mb-4 text-lg font-bold">
              {isGeneral ? "Nova etapa" : `Nova etapa da unidade ${profile.unit?.code ?? ""}`}
            </h2>
            <NewStageForm
              units={isGeneral ? units.filter((unit) => unit.active).map((unit) => ({ id: unit.id, label: `Unidade ${unit.code} · ${unit.name}` })) : null}
            />
          </Card>
        </section>

        <div className="flex flex-col gap-8">
          <section aria-labelledby="padrao" className="flex flex-col gap-4">
            <SectionHeading id="padrao" aside={isGeneral ? undefined : "Definidas pelo admin geral"}>
              Etapas padrão
            </SectionHeading>
            <Card className="p-5">
              <ul aria-label="Etapas padrão" className="divide-y divide-line">
                {globals.map((stage) => (
                  <li key={stage.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{stage.name}</span>
                      <Badge tone={outcomeTone[stage.outcome]}>{outcomeLabels[stage.outcome]}</Badge>
                      {stage.active ? null : <Badge>Desativada</Badge>}
                      <span className="text-sm text-ink-soft">ordem {stage.position}</span>
                    </div>
                    {isGeneral ? <StageForm stage={stage} /> : null}
                  </li>
                ))}
              </ul>
            </Card>
          </section>

          <section aria-labelledby="extras" className="flex flex-col gap-4">
            <SectionHeading id="extras">{isGeneral ? "Etapas extras das unidades" : "Etapas extras da unidade"}</SectionHeading>
            {byUnit.size ? (
              [...byUnit.entries()].map(([unit, stages]) => (
                <Card key={unit} className="p-5">
                  <h3 className="mb-3 font-bold">Unidade {unit}</h3>
                  <ul aria-label={`Etapas extras da unidade ${unit}`} className="divide-y divide-line">
                    {stages.map((stage) => (
                      <li key={stage.id} className="py-4 first:pt-0 last:pb-0">
                        <StageForm stage={stage} />
                      </li>
                    ))}
                  </ul>
                </Card>
              ))
            ) : (
              <Card className="p-5">
                <p className="text-sm text-ink-soft">Nenhuma etapa extra ainda. Exemplo: “Teste prático” entre a Triagem e a Entrevista.</p>
              </Card>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
