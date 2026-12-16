"""Acesso ao banco pelo serviço de processamento (chave de serviço, D-04/D-50).

`Repositorio` é o contrato usado pelo trabalhador; `RepositorioSupabase` fala com
o Supabase. Os testes usam um repositório em memória com o mesmo contrato.
"""

from datetime import UTC, datetime, timedelta
from typing import Protocol

from .provedores import ErroTemporario

BUCKET = "curriculos"


def agora() -> str:
    return datetime.now(UTC).isoformat()


class Repositorio(Protocol):
    def reivindicar(self) -> dict | None: ...
    def carregar_curriculo(self, resume_id: str) -> dict | None: ...
    def baixar_arquivo(self, storage_key: str) -> bytes: ...
    def marcar_curriculo(self, resume_id: str, status: str) -> None: ...
    def registrar_etapa(self, resume_id: str, tentativa: int, status: str, etapa: str,
                        erro: str | None = None, concluida: bool = False) -> None: ...
    def gravar_analise(self, analise: dict) -> str: ...
    def concluir_job(self, job: dict, analysis_id: str) -> None: ...
    def reagendar_job(self, job: dict, segundos: int, mensagem: str) -> None: ...
    def adiar_job(self, job: dict, segundos: int) -> None: ...
    def falhar_job(self, job: dict, mensagem: str, analysis_id: str | None = None) -> None: ...
    def carregar_candidatura(self, application_id: str) -> dict | None: ...
    def perfil_aprovado(self, candidate_id: str) -> dict | None: ...
    def curriculo_vigente(self, candidate_id: str) -> dict | None: ...
    def extracao_mais_recente(self, resume_id: str) -> dict | None: ...
    def ultimo_job_extracao(self, resume_id: str) -> dict | None: ...
    def enfileirar_extracao(self, resume_id: str) -> None: ...
    # Recebimento automático (Fase 8)
    def registrar_mensagem(self, canal: str, id_externo: str, remetente: str | None, assunto: str | None,
                           recebido_em: str | None, anexos: int, formulario: dict | None = None) -> tuple[str, bool]: ...
    def registrar_anexo(self, mensagem_id: str, indice: int, nome: str | None, mime: str | None,
                        tamanho: int | None, sha256: str | None, chave: str | None, status: str,
                        motivo: str | None) -> tuple[str, str]: ...
    def enviar_arquivo(self, chave: str, dados: bytes, mime: str) -> None: ...
    def apagar_arquivo(self, chave: str) -> None: ...
    def mover_arquivo(self, origem: str, destino: str) -> None: ...
    def gravar_chave(self, resume_id: str, chave: str) -> None: ...
    def ligar_curriculo(self, resume_id: str, nome: str | None, email: str | None, telefone: str | None,
                        regiao: str | None, cargo: str | None) -> dict: ...


class RepositorioSupabase:
    def __init__(self, url: str, chave: str):
        from supabase import create_client

        if not url or not chave:
            raise RuntimeError("Configure a URL e a chave secreta do Supabase (SUPABASE_SECRET_KEY).")
        self._c = create_client(url, chave)

    # Fila ------------------------------------------------------------------
    def reivindicar(self) -> dict | None:
        linhas = self._c.rpc("claim_ai_job").execute().data or []
        return linhas[0] if linhas else None

    def concluir_job(self, job, analysis_id):
        self._c.table("ai_jobs").update(
            {"status": "concluido", "analysis_id": analysis_id, "finished_at": agora(), "error_message": None}
        ).eq("id", job["id"]).execute()

    def reagendar_job(self, job, segundos, mensagem):
        quando = (datetime.now(UTC) + timedelta(seconds=segundos)).isoformat()
        self._c.table("ai_jobs").update(
            {"status": "pendente", "run_after": quando, "error_message": mensagem[:1000]}
        ).eq("id", job["id"]).execute()

    def adiar_job(self, job, segundos):
        # Esperar outra etapa (ex.: a leitura do currículo) não conta como tentativa.
        quando = (datetime.now(UTC) + timedelta(seconds=segundos)).isoformat()
        self._c.table("ai_jobs").update(
            {"status": "pendente", "run_after": quando, "attempts": max(job["attempts"] - 1, 0)}
        ).eq("id", job["id"]).execute()

    def falhar_job(self, job, mensagem, analysis_id=None):
        self._c.table("ai_jobs").update(
            {"status": "erro", "error_message": mensagem[:1000], "finished_at": agora(), "analysis_id": analysis_id}
        ).eq("id", job["id"]).execute()

    def enfileirar_extracao(self, resume_id):
        existente = (
            self._c.table("ai_jobs").select("id").eq("resume_id", resume_id)
            .in_("status", ["pendente", "processando"]).execute().data
        )
        if not existente:
            self._c.table("ai_jobs").insert({"analysis_type": "extracao", "resume_id": resume_id}).execute()

    # Currículos --------------------------------------------------------------
    def carregar_curriculo(self, resume_id):
        linhas = (
            self._c.table("resumes").select("id, candidate_id, mime_type, storage_key, is_current, processing_status, inbound_message_id")
            .eq("id", resume_id).limit(1).execute().data
        )
        return linhas[0] if linhas else None

    def baixar_arquivo(self, storage_key):
        try:
            return self._c.storage.from_(BUCKET).download(storage_key)
        except Exception as erro:  # o SDK não tem uma classe única para falhas do Storage
            raise ErroTemporario("Não foi possível baixar o arquivo do currículo.") from erro

    def marcar_curriculo(self, resume_id, status):
        self._c.table("resumes").update({"processing_status": status}).eq("id", resume_id).execute()

    def registrar_etapa(self, resume_id, tentativa, status, etapa, erro=None, concluida=False):
        self._c.table("document_processing").upsert(
            {
                "resume_id": resume_id,
                "attempt": tentativa,
                "step": etapa,
                "status": status,
                "error_message": erro[:4000] if erro else None,
                "finished_at": agora() if concluida else None,
            },
            on_conflict="resume_id,attempt,step",
        ).execute()

    def curriculo_vigente(self, candidate_id):
        linhas = (
            self._c.table("resumes").select("id, processing_status").eq("candidate_id", candidate_id)
            .eq("is_current", True).limit(1).execute().data
        )
        return linhas[0] if linhas else None

    def extracao_mais_recente(self, resume_id):
        linhas = (
            self._c.table("ai_analyses").select("id, result, model, created_at").eq("resume_id", resume_id)
            .eq("analysis_type", "extracao").eq("status", "sucesso").order("created_at", desc=True).limit(1)
            .execute().data
        )
        return linhas[0] if linhas else None

    def ultimo_job_extracao(self, resume_id):
        linhas = (
            self._c.table("ai_jobs").select("id, status").eq("resume_id", resume_id)
            .order("created_at", desc=True).limit(1).execute().data
        )
        return linhas[0] if linhas else None

    # Análises ----------------------------------------------------------------
    def gravar_analise(self, analise):
        return self._c.table("ai_analyses").insert(analise).execute().data[0]["id"]

    def carregar_candidatura(self, application_id):
        linhas = (
            self._c.table("job_applications")
            .select(
                "id, candidate_id, unit_id, jobs(id, title, description, required_requirements, desired_requirements,"
                " competencies, education_level, experience, status, job_positions(name))"
            )
            .eq("id", application_id).limit(1).execute().data
        )
        return linhas[0] if linhas else None

    def perfil_aprovado(self, candidate_id):
        linhas = (
            self._c.table("candidate_profiles").select("data, source_analysis_id, reviewed_at")
            .eq("candidate_id", candidate_id).limit(1).execute().data
        )
        return linhas[0] if linhas else None

    # Recebimento automático (Fase 8) ------------------------------------------
    def registrar_mensagem(self, canal, id_externo, remetente, assunto, recebido_em, anexos, formulario=None):
        linha = self._c.rpc(
            "register_inbound_message",
            {
                "p_channel": canal,
                "p_external_id": id_externo,
                "p_sender": remetente,
                "p_subject": assunto,
                "p_received_at": recebido_em,
                "p_attachments": anexos,
                "p_form": formulario,
            },
        ).execute().data[0]
        return linha["message_id"], linha["already_received"]

    def registrar_anexo(self, mensagem_id, indice, nome, mime, tamanho, sha256, chave, status, motivo):
        linha = self._c.rpc(
            "register_inbound_resume",
            {
                "p_message": mensagem_id,
                "p_index": indice,
                "p_filename": nome,
                "p_mime": mime,
                "p_size": tamanho,
                "p_sha256": sha256,
                "p_storage_key": chave,
                "p_status": status,
                "p_reason": motivo,
            },
        ).execute().data[0]
        return linha["resume_id"], linha["outcome"]

    def enviar_arquivo(self, chave, dados, mime):
        try:
            self._c.storage.from_(BUCKET).upload(chave, dados, {"content-type": mime, "upsert": "false"})
        except Exception as erro:
            raise ErroTemporario("Não foi possível guardar o arquivo recebido.") from erro

    def apagar_arquivo(self, chave):
        try:
            self._c.storage.from_(BUCKET).remove([chave])
        except Exception:  # sobra na pasta entrada/ não afeta ninguém; só registra
            import logging

            logging.getLogger("superrh.repositorio").warning("Não foi possível apagar %s", chave)

    def mover_arquivo(self, origem, destino):
        armazenamento = self._c.storage.from_(BUCKET)
        try:
            armazenamento.move(origem, destino)
        except Exception as erro:
            # Nova tentativa depois de uma falha no meio: o arquivo pode já estar no destino.
            pasta, nome = destino.rsplit("/", 1)
            existentes = armazenamento.list(pasta, {"search": nome}) or []
            if not any(item.get("name") == nome for item in existentes):
                raise ErroTemporario("Não foi possível mover o arquivo para a pasta do candidato.") from erro

    def gravar_chave(self, resume_id, chave):
        self._c.table("resumes").update({"storage_key": chave}).eq("id", resume_id).execute()

    def ligar_curriculo(self, resume_id, nome, email, telefone, regiao, cargo):
        return self._c.rpc(
            "link_inbound_resume",
            {
                "p_resume": resume_id,
                "p_name": nome,
                "p_email": email,
                "p_phone": telefone,
                "p_region": regiao,
                "p_position": cargo,
            },
        ).execute().data[0]
