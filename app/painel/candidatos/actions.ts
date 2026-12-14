"use server";

import { createHash } from "node:crypto";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import type { FormState } from "@/components/form";
import { getSession, type CurrentProfile } from "@/lib/auth/dal";
import {
  cleanText,
  isUuid,
  matchesSignature,
  MAX_RESUME_BYTES,
  resumeMimeFromName,
  validateCandidate,
  type CandidateInput,
} from "@/lib/candidates/rules";
import { createClient } from "@/lib/supabase/server";
import { demoBlocked, isDemo } from "@/lib/demo/mode";

const notAllowed: FormState = { status: "error", message: "Você não tem permissão para esta ação." };

async function activeProfile(): Promise<CurrentProfile | null> {
  const session = await getSession();
  return session.status === "active" ? session.profile : null;
}

function readCandidate(formData: FormData): CandidateInput {
  return {
    fullName: cleanText(formData.get("fullName"), 200),
    email: cleanText(formData.get("email"), 320).toLowerCase(),
    phone: cleanText(formData.get("phone"), 40),
    regionDeclared: cleanText(formData.get("regionDeclared"), 200),
    desiredPosition: cleanText(formData.get("desiredPosition"), 120),
  };
}

export type RegisterState = FormState & { duplicateId?: string };

/**
 * Cadastro manual (D-42). Quem é de uma unidade deixa o candidato disponível para
 * ela; a região identificada libera para as unidades da região. Tudo é decidido
 * pela função register_candidate no banco, com a sessão de quem cadastra.
 */
export async function registerCandidate(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  if (isDemo) return demoBlocked("o cadastro de candidatos fica desativado, para que ninguém envie dados pessoais reais.");
  const profile = await activeProfile();
  if (!profile) return notAllowed;

  const input = readCandidate(formData);
  const values = { ...input };
  const fieldErrors = validateCandidate(input);
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("register_candidate", {
      p_full_name: input.fullName,
      p_email: input.email,
      p_phone: input.phone,
      p_region_declared: input.regionDeclared,
      p_desired_position: input.desiredPosition,
    })
    .single();

  if (error || !data) {
    return { status: "error", message: "Não foi possível cadastrar. Confira os dados e tente de novo.", values };
  }
  if (data.outcome === "duplicate_visible" && data.candidate_id) {
    return {
      status: "error",
      message: "Já existe um cadastro com este e-mail.",
      duplicateId: data.candidate_id,
      values,
    };
  }
  if (data.outcome === "duplicate_hidden") {
    return {
      status: "error",
      message:
        "Já existe um cadastro com este e-mail, ainda não liberado para a sua unidade. Peça ao admin geral para liberar.",
      values,
    };
  }

  redirect(`/painel/candidatos/${data.candidate_id}?cadastro=novo`);
}

/** Correção do cadastro central: só o admin geral (D-40). O RLS confere de novo. */
export async function updateCandidate(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemo) return demoBlocked("a edição dos dados pessoais dos candidatos fica desativada.");
  const profile = await activeProfile();
  if (!profile || profile.role !== "admin_geral") return notAllowed;

  const candidateId = String(formData.get("candidateId") ?? "");
  if (!isUuid(candidateId)) return notAllowed;

  const input = readCandidate(formData);
  const regionId = String(formData.get("regionId") ?? "");
  const values = { ...input, regionId };
  const fieldErrors = validateCandidate(input);
  if (regionId && !isUuid(regionId)) fieldErrors.regionId = ["Escolha uma região da lista."];
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("candidates")
    .update({
      full_name: input.fullName,
      email: input.email || null,
      phone: input.phone || null,
      region_declared: input.regionDeclared || null,
      desired_position: input.desiredPosition || null,
      region_id: regionId || null,
      // Região escolhida por uma pessoa = revisada; sem região, volta para revisão.
      region_status: regionId ? "revisada" : input.regionDeclared ? "ambigua" : "nao_identificada",
    })
    .eq("id", candidateId)
    .select("id");

  if (error?.code === "23505") {
    return { status: "error", fieldErrors: { email: ["Outro candidato já usa este e-mail."] }, values };
  }
  if (error) return { status: "error", message: "Não foi possível salvar. Tente de novo.", values };
  if (!data?.length) return notAllowed;

  refresh();
  return { status: "success", message: "Cadastro atualizado." };
}

/** Marca que não é duplicata (admin geral). */
export async function clearDuplicate(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemo) return demoBlocked("a revisão de possíveis duplicatas fica desativada.");
  const profile = await activeProfile();
  if (!profile || profile.role !== "admin_geral") return notAllowed;
  const candidateId = String(formData.get("candidateId") ?? "");
  if (!isUuid(candidateId)) return notAllowed;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("candidates")
    .update({ duplicate_suspect: false })
    .eq("id", candidateId)
    .select("id");
  if (error || !data?.length) return notAllowed;

  refresh();
  return { status: "success", message: "Alerta de duplicidade removido." };
}

/**
 * Libera, revoga ou reativa o acesso de uma unidade ao candidato (admin geral).
 * Liberar não é candidatar: a candidatura a uma vaga vem na Fase 6.
 */
export async function setAvailability(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await activeProfile();
  if (!profile || profile.role !== "admin_geral") return notAllowed;

  const candidateId = String(formData.get("candidateId") ?? "");
  const unitId = String(formData.get("unitId") ?? "");
  const intent = String(formData.get("intent") ?? "");
  if (!isUuid(candidateId) || !isUuid(unitId)) return { status: "error", message: "Escolha a unidade." };

  const supabase = await createClient();
  const now = new Date().toISOString();

  if (intent === "revogar") {
    const { data, error } = await supabase
      .from("candidate_units")
      .update({ status: "revogado", revoked_at: now, revoked_by: profile.id })
      .eq("candidate_id", candidateId)
      .eq("unit_id", unitId)
      .select("unit_id");
    if (error || !data?.length) return notAllowed;
    refresh();
    return { status: "success", message: "Acesso da unidade revogado." };
  }

  // Liberar: reativa se já existiu; senão cria.
  const { data: existing } = await supabase
    .from("candidate_units")
    .select("status")
    .eq("candidate_id", candidateId)
    .eq("unit_id", unitId)
    .maybeSingle();

  const { error } = existing
    ? await supabase
        .from("candidate_units")
        .update({
          status: "ativo",
          revoked_at: null,
          revoked_by: null,
          source: "manual",
          made_available_at: now,
          made_available_by: profile.id,
        })
        .eq("candidate_id", candidateId)
        .eq("unit_id", unitId)
    : await supabase
        .from("candidate_units")
        .insert({ candidate_id: candidateId, unit_id: unitId, source: "manual", made_available_by: profile.id });

  if (error) return { status: "error", message: "Não foi possível liberar. Tente de novo." };
  refresh();
  return { status: "success", message: "Candidato liberado para a unidade." };
}

/**
 * Observação da unidade ou anotação privada (D-22). A unidade é sempre a de quem
 * escreve; o banco confere que o candidato está disponível para ela.
 */
export async function addNote(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await activeProfile();
  if (!profile?.unit) return notAllowed;

  const candidateId = String(formData.get("candidateId") ?? "");
  const kind = formData.get("kind") === "anotacao_privada" ? "anotacao_privada" : "observacao";
  const body = String(formData.get("body") ?? "").trim();
  if (!isUuid(candidateId)) return notAllowed;
  if (body.length < 2 || body.length > 2000) {
    return { status: "error", fieldErrors: { body: ["Escreva entre 2 e 2.000 caracteres."] }, values: { body } };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("candidate_notes").insert({
    candidate_id: candidateId,
    unit_id: profile.unit.id,
    kind,
    body,
    author_id: profile.id,
  });
  if (error) return { status: "error", message: "Não foi possível salvar a observação.", values: { body } };

  refresh();
  return { status: "success", message: kind === "observacao" ? "Observação salva." : "Anotação privada salva." };
}

/**
 * Registra um currículo já enviado ao bucket privado pelo navegador (D-39).
 * Confere tamanho e assinatura do arquivo, calcula o hash e chama register_resume,
 * que confirma o armazenamento. Se algo falhar, o envio é apagado.
 */
export async function registerResume(input: {
  candidateId: string;
  storageKey: string;
  filename: string;
  makeCurrent: boolean;
}): Promise<FormState> {
  if (isDemo) return demoBlocked("o envio de currículos fica desativado, para que ninguém envie dados pessoais reais.");
  const profile = await activeProfile();
  if (!profile) return notAllowed;

  // Ação do servidor é um endereço público: o formato da entrada não é confiável.
  const { candidateId, storageKey, filename, makeCurrent } = input ?? {};
  if (typeof candidateId !== "string" || typeof storageKey !== "string" || typeof filename !== "string") return notAllowed;
  if (typeof makeCurrent !== "boolean") return notAllowed;
  if (!isUuid(candidateId) || !storageKey.startsWith(`${candidateId}/`) || storageKey.includes("..")) {
    return notAllowed;
  }

  const supabase = await createClient();
  const bucket = supabase.storage.from("curriculos");
  const discard = async (message: string): Promise<FormState> => {
    await bucket.remove([storageKey]);
    return { status: "error", message };
  };

  const mime = resumeMimeFromName(filename);
  if (!mime) return discard("Formato não aceito. Envie PDF, DOCX, JPG ou PNG.");

  const { data: blob, error: downloadError } = await bucket.download(storageKey);
  if (downloadError || !blob) return discard("Não foi possível confirmar o arquivo enviado. Tente de novo.");
  if (blob.size > MAX_RESUME_BYTES) return discard("O arquivo passa de 10 MB.");

  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (!matchesSignature(bytes, mime)) {
    return discard("O conteúdo do arquivo não corresponde ao formato. Envie outro arquivo.");
  }
  const sha256 = createHash("sha256").update(bytes).digest("hex");

  const { error } = await supabase.rpc("register_resume", {
    p_candidate_id: candidateId,
    p_storage_key: storageKey,
    p_original_filename: filename.slice(0, 255),
    p_sha256: sha256,
    p_make_current: makeCurrent,
  });

  if (error?.code === "23505") return discard("Este arquivo já foi enviado para este candidato.");
  if (error) return discard("Não foi possível registrar o currículo. Tente de novo.");

  refresh();
  return { status: "success", message: "Currículo recebido e armazenado." };
}
