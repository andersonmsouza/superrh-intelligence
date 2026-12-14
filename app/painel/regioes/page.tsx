import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Badge, Card, Notice, PageHeader, PageSkeleton, SectionHeading } from "@/components/ui";
import { requireRole } from "@/lib/auth/dal";
import { countCandidates } from "@/lib/candidates/queries";
import { listUnits } from "@/lib/panel/queries";
import { createClient } from "@/lib/supabase/server";

import { NewRegionForm, RegionForm } from "./region-forms";

export const metadata: Metadata = { title: "Regiões" };

export default function RegionsPage() {
  return (
    <Suspense fallback={<PageSkeleton blocks={4} />}>
      <Regions />
    </Suspense>
  );
}

/** Regiões e associação região → unidade: só o admin geral (aqui e no RLS). */
async function Regions() {
  await requireRole("admin_geral");
  const supabase = await createClient();
  const [{ data: regions, error }, { data: links }, { units }, counts] = await Promise.all([
    supabase.from("regions").select("id, name, aliases, active").order("active", { ascending: false }).order("name"),
    supabase.from("unit_regions").select("unit_id, region_id"),
    listUnits(),
    countCandidates(),
  ]);

  const unitsByRegion = new Map<string, string[]>();
  for (const link of links ?? []) {
    unitsByRegion.set(link.region_id, [...(unitsByRegion.get(link.region_id) ?? []), link.unit_id]);
  }
  const unitLabel = new Map(units.map((unit) => [unit.id, unit.code]));
  const linked = (regions ?? []).filter((region) => unitsByRegion.has(region.id));

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Regiões"
        description="Onde os candidatos moram e quais unidades recebem os candidatos de cada região. Ligar uma região a uma unidade libera para ela os candidatos dessa região, inclusive os já cadastrados."
      />

      {counts.regionReview ? (
        <Notice>
          {counts.regionReview} {counts.regionReview === 1 ? "candidato está" : "candidatos estão"} com a região a revisar.{" "}
          <Link href="/painel/candidatos?revisao=regiao" className="font-semibold underline underline-offset-4">
            Ver candidatos
          </Link>
        </Notice>
      ) : null}
      {error ? <Notice tone="negative">Não foi possível carregar as regiões. Recarregue a página.</Notice> : null}
      {!linked.length && !error ? (
        <Notice>Nenhuma região está ligada a uma unidade ainda. Até isso ser feito, só o cadastro manual libera candidatos.</Notice>
      ) : null}

      <div className="grid items-start gap-8 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <section aria-labelledby="nova" className="xl:sticky xl:top-6">
          <Card className="p-5">
            <h2 id="nova" className="mb-4 text-lg font-bold">
              Nova região
            </h2>
            <NewRegionForm />
          </Card>
        </section>

        <section aria-labelledby="lista" className="min-w-0">
          <SectionHeading id="lista" aside={`${regions?.length ?? 0} regiões · ${linked.length} ligadas a unidades`}>
            Regiões cadastradas
          </SectionHeading>
          <Card>
            <ul className="divide-y divide-line">
              {(regions ?? []).map((region) => {
                const unitIds = unitsByRegion.get(region.id) ?? [];
                return (
                  <li key={region.id} className="p-4">
                    <details>
                      <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                        <span className={`font-semibold ${region.active ? "" : "text-ink-soft"}`}>{region.name}</span>
                        {region.active ? null : <Badge tone="negative">Inativa</Badge>}
                        {unitIds.length ? (
                          unitIds
                            .map((id) => unitLabel.get(id) ?? "?")
                            .sort()
                            .map((code) => (
                              <Badge key={code} tone="highlight">{`Unidade ${code}`}</Badge>
                            ))
                        ) : (
                          <span className="text-sm text-ink-soft">sem unidade</span>
                        )}
                      </summary>
                      <div className="mt-4">
                        <RegionForm region={{ ...region, unitIds }} units={units.filter((unit) => unit.active)} />
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          </Card>
        </section>
      </div>
    </div>
  );
}
