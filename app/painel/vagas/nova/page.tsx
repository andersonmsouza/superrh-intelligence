import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Card, PageHeader, PageSkeleton } from "@/components/ui";
import { requireActiveProfile } from "@/lib/auth/dal";
import { listPositions } from "@/lib/jobs/queries";
import { listUnits } from "@/lib/panel/queries";

import { createJob } from "../actions";
import { JobForm } from "../job-form";

export const metadata: Metadata = { title: "Nova vaga" };

export default function NewJobPage() {
  return (
    <Suspense fallback={<PageSkeleton blocks={2} />}>
      <NewJob />
    </Suspense>
  );
}

async function NewJob() {
  const profile = await requireActiveProfile();
  const isGeneral = profile.role === "admin_geral";
  const [positions, { units }] = await Promise.all([listPositions(), isGeneral ? listUnits() : Promise.resolve({ units: [] })]);

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm">
        <Link href="/painel/vagas" className="font-semibold underline underline-offset-4">
          ← Vagas
        </Link>
      </p>
      <PageHeader
        title="Nova vaga"
        description={
          isGeneral
            ? "Escolha a unidade da vaga. Só a equipe dela e o admin geral veem a vaga e as candidaturas."
            : `Vaga da unidade ${profile.unit?.name ?? ""}. Salve como rascunho para revisar ou publique para receber candidatos.`
        }
      />
      <Card className="max-w-4xl p-5 sm:p-6">
        <JobForm
          action={createJob}
          defaults={{ positionId: "", title: "", description: "", required: "", desired: "", competencies: "", educationLevel: "", experience: "" }}
          positions={positions.filter((position) => position.active).map((position) => ({ value: position.id, label: position.name }))}
          units={isGeneral ? units.filter((unit) => unit.active).map((unit) => ({ value: unit.id, label: `${unit.code} · ${unit.name}` })) : undefined}
          submit={[
            { label: "Publicar vaga", intent: "publicar", primary: true },
            { label: "Salvar rascunho", intent: "rascunho" },
          ]}
        />
      </Card>
    </div>
  );
}
