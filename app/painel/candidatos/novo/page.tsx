import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { requireActiveProfile } from "@/lib/auth/dal";
import { listRegions } from "@/lib/candidates/queries";
import { isDemo } from "@/lib/demo/mode";

import { CandidateForm } from "./candidate-form";

export const metadata: Metadata = { title: "Cadastrar candidato" };

export default function NewCandidatePage() {
  return (
    <Suspense fallback={<PageSkeleton blocks={1} />}>
      <NewCandidate />
    </Suspense>
  );
}

async function NewCandidate() {
  const profile = await requireActiveProfile();
  const regions = await listRegions();
  const isGeneral = profile.role === "admin_geral";

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm">
        <Link href="/painel/candidatos" className="font-semibold underline underline-offset-4">
          ← Candidatos
        </Link>
      </p>
      <PageHeader
        title="Cadastrar candidato"
        description={
          isGeneral
            ? "O candidato fica disponível para as unidades ligadas à região informada. Se a região não for reconhecida, só você vê até revisar."
            : `O candidato fica disponível para a unidade ${profile.unit?.name ?? ""} e para as unidades ligadas à região informada.`
        }
      />
      {isDemo ? (
        <div className="max-w-2xl">
          <Notice>
            Na demonstração, o cadastro de candidatos fica desativado, para que ninguém envie dados pessoais reais. Explore
            os candidatos fictícios em Candidatos e nas vagas.
          </Notice>
        </div>
      ) : (
      <Card className="max-w-2xl p-5 sm:p-6">
        <CandidateForm regions={regions.filter((region) => region.active).map((region) => region.name)} />
      </Card>
      )}
      <p className="max-w-2xl text-sm text-ink-soft">
        Use apenas dados fictícios enquanto a política de LGPD (P-05) não for definida. O currículo é enviado na ficha,
        depois do cadastro.
      </p>
    </div>
  );
}
