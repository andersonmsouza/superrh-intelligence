import { existsSync, readFileSync } from "node:fs";

import { createClient } from "@supabase/supabase-js";

/**
 * Acesso de serviço SÓ para preparar e limpar os testes no superrh-dev:
 * descobrir o id de um candidato fictício e apagar o que os testes criaram.
 * As verificações de permissão são sempre feitas pela interface, com os
 * usuários fictícios.
 */
function serviceClient() {
  const env = Object.fromEntries(
    (existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "")
      .split("\n")
      .filter((line) => /^[A-Z_][A-Z0-9_]*=/.test(line))
      .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1).trim()]),
  );
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SECRET_KEY;
  if (!url?.includes("omlahripqjjqsufmzfcy") || !key) throw new Error("Testes só rodam no superrh-dev com .env.local.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** E-mails dos candidatos fictícios criados por scripts/dados-ficticios.mjs. */
export const demoCandidateEmail = (n: number) => `superrh.demo.ficticio.candidato.${String(n).padStart(2, "0")}@example.com`;

/** Prefixo dos candidatos criados pelos testes (o demo:limpar também os apaga). */
export const E2E_CANDIDATE_PREFIX = "superrh.demo.ficticio.candidato.e2e.";

export async function candidateIdByEmail(email: string): Promise<string> {
  const { data, error } = await serviceClient().from("candidates").select("id").eq("email", email).single();
  if (error || !data) throw new Error(`Candidato fictício ${email} não encontrado. Rode npm run demo:criar.`);
  return data.id;
}

/** Apaga os candidatos criados por execuções de teste (e os arquivos deles). */
export async function removeE2eCandidates() {
  const admin = serviceClient();
  const { data } = await admin.from("candidates").select("id").like("email", `${E2E_CANDIDATE_PREFIX}%`);
  for (const { id } of data ?? []) {
    const { data: files } = await admin.storage.from("curriculos").list(id);
    if (files?.length) await admin.storage.from("curriculos").remove(files.map((file) => `${id}/${file.name}`));
  }
  if (data?.length) await admin.from("candidates").delete().in("id", data.map((row) => row.id));
}

/** Título das vagas criadas pelos testes (o demo:limpar também as apaga, pelo sufixo). */
export const E2E_JOB_PREFIX = "Teste E2E";

export async function jobIdByTitle(title: string): Promise<string> {
  const { data, error } = await serviceClient().from("jobs").select("id").eq("title", title).single();
  if (error || !data) throw new Error(`Vaga fictícia "${title}" não encontrada. Rode npm run demo:criar.`);
  return data.id;
}

/** Apaga as vagas criadas por execuções de teste (e as candidaturas delas). */
export async function removeE2eJobs() {
  const admin = serviceClient();
  const { data } = await admin.from("jobs").select("id").like("title", `${E2E_JOB_PREFIX}%`);
  const ids = (data ?? []).map((row) => row.id);
  if (!ids.length) return;
  await admin.from("job_applications").delete().in("job_id", ids);
  const { error } = await admin.from("jobs").delete().in("id", ids);
  if (error) throw new Error(`Não foi possível limpar as vagas de teste: ${error.message}`);
}

/**
 * Candidato FICTÍCIO com análises de IA prontas (Fase 7), na vaga aberta da U01.
 * As análises são gravadas direto (modelo "falso/teste-e2e"): os testes da interface
 * não dependem do serviço de processamento nem de um fornecedor de IA.
 */
export async function seedAiCandidate() {
  const admin = serviceClient();
  const tag = Date.now().toString(36);
  const fail = (step: string, error: { message: string } | null) => {
    if (error) throw new Error(`Preparação da IA (${step}): ${error.message}`);
  };
  const { data: unit } = await admin.from("units").select("id").eq("code", "01").single();
  const jobId = await jobIdByTitle("Operador(a) de caixa — turno da tarde (Fictício)");
  const name = `Paula IA ${tag} (Fictício)`;

  const { data: candidate, error: candidateError } = await admin
    .from("candidates")
    .insert({ full_name: name, email: `${E2E_CANDIDATE_PREFIX}ia.${tag}@example.com` })
    .select("id")
    .single();
  fail("candidato", candidateError);
  fail("unidade", (await admin.from("candidate_units").insert({ candidate_id: candidate!.id, unit_id: unit!.id, source: "manual" })).error);

  // Já "analisado": não entra na fila de leitura.
  const { data: resume, error: resumeError } = await admin
    .from("resumes")
    .insert({
      candidate_id: candidate!.id,
      channel: "email",
      source_reference: "teste e2e",
      original_filename: "curriculo-ficticio.pdf",
      mime_type: "application/pdf",
      file_size_bytes: 1000,
      file_sha256: "e".repeat(64),
      storage_provider: "supabase_storage",
      storage_key: `${candidate!.id}/e2e.pdf`,
      stored_at: new Date().toISOString(),
      processing_status: "analisado",
      is_current: true,
    })
    .select("id")
    .single();
  fail("currículo", resumeError);

  const field = (valor: string | null, confianca = "encontrado") => ({ valor, confianca: valor ? confianca : "nao_identificado" });
  const extraction = {
    nome: field(name),
    email: field(null),
    telefone: field(null),
    regiao_declarada: field("Samambaia"),
    cargo_pretendido: field("Operadora de caixa"),
    disponibilidade: field("Fins de semana", "inferido"),
    escolaridade: { nivel: "medio_completo", descricao: "Ensino médio completo", confianca: "encontrado" },
    formacoes: [],
    cursos: [{ nome: "Operação de PDV", instituicao: null, carga_horaria_horas: 16, ano: 2021, confianca: "encontrado" }],
    certificacoes: [],
    experiencias: [
      { empresa: "Mercado Exemplo", cargo: "Operadora de caixa", inicio: "2021-03", fim: null, atual: true,
        atividades: ["Fechamento de caixa"], confianca: "encontrado" },
    ],
    competencias: [{ valor: "Comunicação", confianca: "encontrado" }, { valor: "Agilidade", confianca: "inferido" }],
    informacoes_ausentes: ["Pretensão salarial"],
    resumo: "Operadora de caixa com experiência em supermercado.",
  };
  const { data: extractionRow, error: extractionError } = await admin
    .from("ai_analyses")
    .insert({
      analysis_type: "extracao",
      resume_id: resume!.id,
      status: "sucesso",
      model: "falso/teste-e2e",
      prompt_version: "extracao-v1",
      result: { dados: extraction, calculado: { tempo_experiencia_meses: 70 }, leitura: { metodo: "texto_pdf" } },
    })
    .select("id")
    .single();
  fail("extração", extractionError);

  const { data: application, error: applicationError } = await admin
    .from("job_applications")
    .insert({ job_id: jobId, candidate_id: candidate!.id, unit_id: unit!.id })
    .select("id")
    .single();
  fail("candidatura", applicationError);

  const criterion = (criterio: string, nome: string, peso: number, nota: number | null, origem: string, justificativa: string) => ({
    criterio, nome, peso, nota, incluido: nota !== null, origem, justificativa,
  });
  const { data: match, error: matchError } = await admin
    .from("ai_analyses")
    .insert({
      analysis_type: "compatibilidade",
      application_id: application!.id,
      status: "sucesso",
      model: "falso/teste-e2e",
      prompt_version: "compatibilidade-v1",
      criteria_version: "v1",
      weights: { experiencia_relacionada: 30 },
      score: 82.5,
      result: {
        score: 82.5,
        score_sem_teto: 82.5,
        teto_aplicado: false,
        requisitos_obrigatorios_nao_atendidos: [],
        criterios: [
          criterion("experiencia_relacionada", "Experiência relacionada à função", 30, 90, "modelo", "Operadora de caixa desde 2021."),
          criterion("requisitos_obrigatorios", "Requisitos obrigatórios", 25, 75, "codigo", "1 de 2 atendidos."),
          criterion("escolaridade", "Escolaridade", 10, 100, "codigo", "Tem médio completo; a vaga pede médio completo."),
        ],
        requisitos_obrigatorios: [
          { requisito: "Ensino médio completo", situacao: "atendido", evidencia: "Ensino médio completo." },
          { requisito: "Disponibilidade aos fins de semana", situacao: "sem_informacao", evidencia: "Não informado." },
        ],
        requisitos_desejaveis: [],
        pontos_fortes: ["Experiência com fechamento de caixa"],
        pontos_a_confirmar: ["Confirmar: Disponibilidade aos fins de semana"],
        informacoes_ausentes: [],
        justificativa: "Perfil aderente à função de caixa.",
        fonte: "extracao",
      },
    })
    .select("id")
    .single();
  fail("comparação", matchError);
  // O gatilho pôs a comparação na fila: marca como concluída com a análise acima.
  fail(
    "fila",
    (await admin.from("ai_jobs").update({ status: "concluido", analysis_id: match!.id, finished_at: new Date().toISOString() })
      .eq("application_id", application!.id)).error,
  );

  return { candidateId: candidate!.id, applicationId: application!.id, jobId, name, extractionId: extractionRow!.id };
}

/** Mensagens fictícias de recebimento criadas pelos testes (Fase 8): identificador com este prefixo. */
export const E2E_INBOUND_PREFIX = "<e2e-recebimento-";

/**
 * Prepara recebimentos FICTÍCIOS pelas mesmas funções que o serviço usa (service_role):
 * uma mensagem sem anexo e um arquivo em formato não aceito.
 */
export async function seedInbound() {
  const admin = serviceClient();
  const tag = Date.now().toString(36);
  const message = async (id: string, subject: string, attachments: number) => {
    const { data, error } = await admin.rpc("register_inbound_message", {
      p_channel: "email",
      p_external_id: `${E2E_INBOUND_PREFIX}${tag}-${id}@teste.invalid>`,
      p_sender: `Remetente E2E ${tag} <e2e.${tag}@example.com>`,
      p_subject: subject,
      p_received_at: new Date().toISOString(),
      p_attachments: attachments,
    });
    if (error || !data?.[0]) throw new Error(`Preparação do recebimento: ${error?.message}`);
    return data[0].message_id as string;
  };
  const register = async (messageId: string, args: { filename: string | null; status: "rejeitado" | "sem_documento"; reason: string }) => {
    const { error } = await admin.rpc("register_inbound_resume", {
      p_message: messageId,
      p_index: 0,
      p_filename: args.filename,
      p_mime: null,
      p_size: args.filename ? 500 : null,
      p_sha256: null,
      p_storage_key: null,
      p_status: args.status,
      p_reason: args.reason,
    });
    if (error) throw new Error(`Preparação do anexo: ${error.message}`);
  };
  const subjectNoFile = `Sem anexo ${tag} (fictício)`;
  await register(await message("a", subjectNoFile, 0), { filename: null, status: "sem_documento", reason: "Mensagem sem anexo: revisar manualmente (D-07)." });
  const fileName = `foto-${tag}.gif`;
  await register(await message("b", `Foto ${tag} (fictício)`, 1), { filename: fileName, status: "rejeitado", reason: "Formato não aceito. Aceitos: PDF, DOCX, JPG e PNG." });
  return { subjectNoFile, fileName };
}

/** Apaga os recebimentos criados pelos testes. */
export async function removeE2eInbound() {
  const admin = serviceClient();
  const { data } = await admin.from("inbound_messages").select("id").like("external_id", `${E2E_INBOUND_PREFIX}%`);
  const ids = (data ?? []).map((row) => row.id);
  if (!ids.length) return;
  await admin.from("resumes").delete().in("inbound_message_id", ids);
  const { error } = await admin.from("inbound_messages").delete().in("id", ids);
  if (error) throw new Error(`Não foi possível limpar os recebimentos de teste: ${error.message}`);
}

/**
 * Vaga FICTÍCIA aberta na U01 com o Carlos (demo 02) em Triagem, para testar o funil
 * (Fase 9) sem mexer nas vagas de demonstração. Apagada por removeE2eJobs.
 */
export async function seedRecruitmentJob() {
  const admin = serviceClient();
  const tag = Date.now().toString(36);
  const { data: unit } = await admin.from("units").select("id").eq("code", "01").single();
  const { data: position } = await admin.from("job_positions").select("id").eq("name", "Repositor(a)").single();
  const title = `${E2E_JOB_PREFIX} funil ${tag} (Fictício)`;
  const { data: job, error: jobError } = await admin
    .from("jobs")
    .insert({ unit_id: unit!.id, title, status: "aberta", position_id: position!.id })
    .select("id")
    .single();
  if (jobError || !job) throw new Error(`Preparação do funil (vaga): ${jobError?.message}`);
  const { data: candidate } = await admin.from("candidates").select("id, full_name").eq("email", demoCandidateEmail(2)).single();
  if (!candidate) throw new Error("Candidato fictício 02 não encontrado. Rode npm run demo:criar.");
  const { data: application, error } = await admin
    .from("job_applications")
    .insert({ job_id: job.id, candidate_id: candidate.id, unit_id: unit!.id })
    .select("id")
    .single();
  if (error || !application) throw new Error(`Preparação do funil (candidatura): ${error?.message}`);
  return { jobId: job.id, title, applicationId: application.id, name: candidate.full_name as string };
}

/** Etapas extras criadas pelos testes (só elas: nome começa com o prefixo). */
export const E2E_STAGE_PREFIX = "Teste E2E";

export async function removeE2eStages() {
  const { error } = await serviceClient().from("recruitment_stages").delete().like("name", `${E2E_STAGE_PREFIX}%`);
  if (error) throw new Error(`Não foi possível limpar as etapas de teste: ${error.message}`);
}

/** Id do candidato fictício e do currículo atual dele (para testar acesso a arquivos). */
export async function demoCandidateWithResume(n: number) {
  const admin = serviceClient();
  const { data, error } = await admin
    .from("candidates")
    .select("id, full_name, resumes(id)")
    .eq("email", demoCandidateEmail(n))
    .single();
  const resumes = (data?.resumes ?? []) as { id: string }[];
  if (error || !data || !resumes.length) throw new Error(`Candidato fictício ${n} sem currículo. Rode npm run demo:criar.`);
  return { candidateId: data.id as string, name: data.full_name as string, resumeId: resumes[0].id };
}
