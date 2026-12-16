import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

import { ATTENTION_STATUSES } from "./rules";

/** Leituras da tela "Recebimentos" (D-54). Só o admin geral enxerga (RLS). */

export const INBOUND_LIMIT = 100;

export async function listInbound({ onlyAttention }: { onlyAttention: boolean }) {
  const supabase = await createClient();
  let query = supabase
    .from("resumes")
    .select(
      "id, processing_status, original_filename, mime_type, received_at, file_sha256, storage_key, attention_resolved_at," +
        " candidate:candidates(id, full_name)," +
        " message:inbound_messages(channel, sender, subject, form_data)," +
        " processing:document_processing(step, status, error_message, created_at)",
    )
    .not("inbound_message_id", "is", null)
    .order("received_at", { ascending: false })
    .order("attachment_index", { ascending: true })
    .limit(INBOUND_LIMIT);
  if (onlyAttention) {
    query = query.in("processing_status", ATTENTION_STATUSES).is("attention_resolved_at", null);
  }
  const { data, error } = await query;
  type Row = {
    id: string;
    processing_status: (typeof ATTENTION_STATUSES)[number] | "recebido" | "armazenado" | "processando" | "processado" | "analisado";
    original_filename: string | null;
    mime_type: string | null;
    received_at: string;
    file_sha256: string | null;
    storage_key: string | null;
    attention_resolved_at: string | null;
    candidate: { id: string; full_name: string | null } | null;
    message: {
      channel: "email" | "whatsapp" | "upload";
      sender: string | null;
      subject: string | null;
      /** Dados do formulário de envio (D-68), quando veio dele. */
      form_data: { nome?: string; telefone?: string; regiao?: string } | null;
    } | null;
    processing: { step: string; status: string; error_message: string | null; created_at: string }[];
  };
  const items = ((data ?? []) as unknown as Row[]).map((row) => {
    const latestMessage = [...row.processing]
      .filter((step) => step.error_message)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.error_message ?? null;
    return { ...row, latestMessage };
  });
  return { items, failed: Boolean(error) };
}

/** Quantas pendências esperam o admin geral (aviso na visão geral). */
export const countInboundAttention = cache(async () => {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("resumes")
    .select("id", { count: "exact", head: true })
    .not("inbound_message_id", "is", null)
    .in("processing_status", ATTENTION_STATUSES)
    .is("attention_resolved_at", null);
  return error ? null : (count ?? 0);
});
