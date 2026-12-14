import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { getCandidateAi } from "@/lib/ai/queries";
import { modelLabel } from "@/lib/ai/rules";
import { requireRole } from "@/lib/auth/dal";
import { getCandidate } from "@/lib/candidates/queries";
import { isUuid } from "@/lib/candidates/rules";

import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Revisar perfil" };

export default function ReviewProfilePage({ params }: PageProps<"/painel/candidatos/[id]/perfil">) {
  return (
    <Suspense fallback={<PageSkeleton blocks={3} />}>
      <ReviewProfile params={params} />
    </Suspense>
  );
}

async function ReviewProfile({ params }: { params: PageProps<"/painel/candidatos/[id]/perfil">["params"] }) {
  await requireRole("admin_geral");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const sheet = await getCandidate(id);
  if (!sheet) notFound();
  const currentResumeId = sheet.resumes.find((resume) => resume.is_current)?.id ?? null;
  const ai = await getCandidateAi(id, currentResumeId);
  if (!ai.extraction) redirect(`/painel/candidatos/${id}`);

  // Revisão de novo sobre a mesma leitura: parte do que já foi aprovado.
  const fromApproved = ai.approved?.data && ai.approved.sourceAnalysisId === ai.extraction.id;
  const data = fromApproved ? ai.approved!.data! : ai.extraction.dados;

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm">
        <Link href={`/painel/candidatos/${id}`} className="font-semibold underline underline-offset-4">
          ← Voltar para a ficha
        </Link>
      </p>
      <PageHeader
        eyebrow={sheet.candidate.full_name ?? "Candidato"}
        title="Revisar perfil profissional"
        description="Confira o que a IA leu do currículo, corrija o que for preciso e aprove. As marcas mostram o nível de confiança da IA em cada informação."
      />
      {ai.approved?.data && !fromApproved ? (
        <Notice>Há uma leitura mais nova do currículo. O formulário mostra a leitura nova; ao aprovar, ela substitui o perfil anterior.</Notice>
      ) : null}
      <p className="text-sm text-ink-soft">
        Leitura de {modelLabel(ai.extraction.model)}. Nome, contatos e região são corrigidos na ficha do candidato.
      </p>
      <Card className="max-w-5xl p-5 sm:p-6">
        <ProfileForm candidateId={id} analysisId={ai.extraction.id} data={data} />
      </Card>
    </div>
  );
}
