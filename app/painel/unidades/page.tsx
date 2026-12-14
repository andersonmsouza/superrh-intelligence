import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { UnitTag } from "@/components/panel/unit-tag";
import { Badge, Card, EmptyState, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { requireRole } from "@/lib/auth/dal";
import { unitHref } from "@/lib/navigation";
import { listUnits } from "@/lib/panel/queries";

import { UnitForm } from "./unit-form";

export const metadata: Metadata = { title: "Unidades" };

export default function UnitsPage() {
  return (
    <Suspense fallback={<PageSkeleton blocks={6} />}>
      <Units />
    </Suspense>
  );
}

/** Gestão das unidades: só o admin geral (conferido aqui e no RLS). */
async function Units() {
  await requireRole("admin_geral");
  const { units, failed } = await listUnits();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Unidades"
        description="Nome e localização de cada unidade. Toda alteração fica registrada na auditoria."
      />
      {failed ? <Notice tone="negative">Não foi possível carregar as unidades. Recarregue a página.</Notice> : null}
      {units.length ? (
        <ul className="flex flex-col gap-4">
          {units.map((unit) => (
            <li key={unit.id}>
              <Card className="flex flex-col gap-4 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <UnitTag code={unit.code} name={unit.name} location={unit.location} />
                  <div className="flex items-center gap-3">
                    {unit.active ? <Badge tone="positive">Ativa</Badge> : <Badge tone="negative">Desativada</Badge>}
                    <Link
                      href={unitHref(unit.code)}
                      className="text-sm font-semibold underline underline-offset-4"
                    >
                      Abrir
                    </Link>
                  </div>
                </div>
                <details className="rounded-md border border-line px-3 py-2">
                  <summary className="cursor-pointer text-sm font-semibold">Editar nome e localização</summary>
                  <div className="mt-3">
                    <UnitForm unit={unit} />
                  </div>
                </details>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Nenhuma unidade encontrada." />
      )}
    </div>
  );
}
