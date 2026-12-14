import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Badge, Card, PageHeader, PageSkeleton, SectionHeading } from "@/components/ui";
import { requireRole } from "@/lib/auth/dal";
import { listPositions } from "@/lib/jobs/queries";

import { NewPositionForm, PositionForm } from "./position-forms";

export const metadata: Metadata = { title: "Cargos" };

export default function PositionsPage() {
  return (
    <Suspense fallback={<PageSkeleton blocks={3} />}>
      <Positions />
    </Suspense>
  );
}

/** Lista padronizada de cargos (D-44): só o admin geral (aqui e no RLS). */
async function Positions() {
  await requireRole("admin_geral");
  const positions = await listPositions();

  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm">
        <Link href="/painel/vagas" className="font-semibold underline underline-offset-4">
          ← Vagas
        </Link>
      </p>
      <PageHeader
        title="Cargos"
        description="Lista padronizada usada nas vagas de toda a rede. Desativar um cargo não altera as vagas que já o usam."
      />
      <div className="grid items-start gap-8 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <section aria-labelledby="novo" className="xl:sticky xl:top-6">
          <Card className="p-5">
            <h2 id="novo" className="mb-4 text-lg font-bold">
              Novo cargo
            </h2>
            <NewPositionForm />
          </Card>
        </section>
        <section aria-labelledby="lista-cargos" className="min-w-0">
          <SectionHeading id="lista-cargos" aside={`${positions.filter((p) => p.active).length} ativos`}>
            Cargos cadastrados
          </SectionHeading>
          <Card>
            <ul className="divide-y divide-line">
              {positions.map((position) => (
                <li key={position.id} className="p-4">
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                      <span className={`font-semibold ${position.active ? "" : "text-ink-soft"}`}>{position.name}</span>
                      {position.active ? null : <Badge tone="negative">Inativo</Badge>}
                    </summary>
                    <div className="mt-4">
                      <PositionForm position={position} />
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      </div>
    </div>
  );
}
