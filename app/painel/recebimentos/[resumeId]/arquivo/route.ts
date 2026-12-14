import type { NextRequest } from "next/server";

import { getSession } from "@/lib/auth/dal";
import { isUuid } from "@/lib/candidates/rules";
import { createClient } from "@/lib/supabase/server";

const SIGNED_URL_SECONDS = 60;

/**
 * Abre um arquivo recebido pelos canais automáticos, inclusive os que ainda não
 * têm candidato (pasta entrada/). Só o admin geral: o RLS e a política do Storage
 * conferem de novo. URL assinada de 60 segundos, nunca guardada (D-39).
 */
export async function GET(_request: NextRequest, ctx: RouteContext<"/painel/recebimentos/[resumeId]/arquivo">) {
  const { resumeId } = await ctx.params;
  const session = await getSession();
  if (session.status !== "active" || session.profile.role !== "admin_geral") return new Response("Sem acesso.", { status: 403 });
  if (!isUuid(resumeId)) return new Response("Não encontrado.", { status: 404 });

  const supabase = await createClient();
  const { data: resume } = await supabase
    .from("resumes")
    .select("storage_provider, storage_key, original_filename, mime_type")
    .eq("id", resumeId)
    .not("inbound_message_id", "is", null)
    .maybeSingle();
  if (!resume?.storage_key || resume.storage_provider !== "supabase_storage") return new Response("Não encontrado.", { status: 404 });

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
