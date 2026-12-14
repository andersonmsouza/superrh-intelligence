import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { requireActiveProfile } from "@/lib/auth/dal";
import { isUuid } from "@/lib/candidates/rules";
import { getJob, listPositions } from "@/lib/jobs/queries";
import { isEditable } from "@/lib/jobs/rules";

import { updateJob } from "../../actions";
import { JobForm } from "../../job-form";

export const metadata: Metadata = { title: "Editar vaga" };

export default function EditJobPage({ params, searchParams }: PageProps<"/painel/vagas/[id]/editar">) {
  return (
    <Suspense fallback={<PageSkeleton blocks={2} />}>
      <EditJob params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EditJob({
  params,
  searchParams,
}: {
  params: PageProps<"/painel/vagas/[id]/editar">["params"];
  searchParams: PageProps<"/painel/vagas/[id]/editar">["searchParams"];
}) {
  await requireActiveProfile();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!isUuid(id)) notFound();
  const [detail, positions] = await Promise.all([getJob(id), listPositions()]);
  if (!detail) notFound();
  const { job } = detail;
  if (!isEditable(job.status)) redirect(`/painel/vagas/${id}`);

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm">
        <Link href={`/painel/vagas/${id}`} className="font-semibold underline underline-offset-4">
          ← Voltar para a vaga
        </Link>
      </p>
      {query.vaga === "copia" ? <Notice>Cópia criada como rascunho. Revise o conteúdo e publique quando estiver pronta.</Notice> : null}
      <PageHeader eyebrow={job.unit ? `Unidade ${job.unit.code} · ${job.unit.name}` : undefined} title="Editar vaga" />
      <Card className="max-w-4xl p-5 sm:p-6">
        <JobForm
          action={updateJob}
          hidden={{ jobId: job.id, isOpen: String(job.status !== "rascunho") }}
          defaults={{
            positionId: job.position_id ?? "",
            title: job.title,
            description: job.description ?? "",
            required: job.required_requirements.join("\n"),
            desired: job.desired_requirements.join("\n"),
            competencies: job.competencies.join("\n"),
            educationLevel: job.education_level ?? "",
            experience: job.experience ?? "",
          }}
          positions={positions
            .filter((position) => position.active || position.id === job.position_id)
            .map((position) => ({ value: position.id, label: position.active ? position.name : `${position.name} (inativo)` }))}
          submit={[{ label: "Salvar alterações", primary: true }]}
        />
      </Card>
    </div>
  );
}
