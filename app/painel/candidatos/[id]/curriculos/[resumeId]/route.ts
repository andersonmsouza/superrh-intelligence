import type { NextRequest } from "next/server";

import { getSession } from "@/lib/auth/dal";
import { isUuid } from "@/lib/candidates/rules";
import { createClient } from "@/lib/supabase/server";

/** Validade do link do arquivo: curta, só para abrir agora (seção 10, D-39). */
const SIGNED_URL_SECONDS = 60;

/**
 * Abre um currículo. Confere a sessão, lê o registro com a sessão do usuário
 * (RLS: só candidatos visíveis) e redireciona para uma URL assinada de curta
 * duração. A URL nunca é guardada no banco nem exibida na página.
 */
export async function GET(_request: NextRequest, ctx: RouteContext<"/painel/candidatos/[id]/curriculos/[resumeId]">) {
  const { id, resumeId } = await ctx.params;
  const session = await getSession();
  if (session.status !== "active") return new Response("Sem acesso.", { status: 403 });
  if (!isUuid(id) || !isUuid(resumeId)) return new Response("Não encontrado.", { status: 404 });

  const supabase = await createClient();
  const { data: resume } = await supabase
    .from("resumes")
    .select("storage_provider, storage_key, original_filename, mime_type")
    .eq("id", resumeId)
    .eq("candidate_id", id)
    .maybeSingle();

  if (!resume?.storage_key || resume.storage_provider !== "supabase_storage") {
    return new Response("Não encontrado.", { status: 404 });
  }

  // DOCX não abre no navegador: baixa com o nome original. PDF e imagens abrem na aba.
  const isDocx = resume.mime_type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const { data, error } = await supabase.storage
    .from("curriculos")
    .createSignedUrl(resume.storage_key, SIGNED_URL_SECONDS, isDocx ? { download: resume.original_filename ?? true } : undefined);

  if (error || !data?.signedUrl) return new Response("Não foi possível abrir o arquivo.", { status: 502 });

  return new Response(null, {
    status: 302,
    headers: { Location: data.signedUrl, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
