"""Integração com o superrh-dev usando um candidato FICTÍCIO criado pelo teste e IA de mentira.

    uv run pytest -m integracao

Confere a chave secreta, o pedido automático da fila, a retirada (claim_ai_job),
o download no Storage, a leitura do PDF e a gravação da análise. Apaga tudo ao final.
"""

import hashlib
import uuid
from datetime import UTC, datetime

import pytest

from superrh.config import carregar
from superrh.provedores.falso import ProvedorFalso
from superrh.repositorio import BUCKET, RepositorioSupabase
from superrh.trabalhador import Trabalhador

from . import documentos
from .test_trabalhador import EXTRACAO

pytestmark = pytest.mark.integracao


@pytest.fixture
def repositorio():
    config = carregar()
    if not config.supabase_chave:
        pytest.skip("Sem SUPABASE_SECRET_KEY no .env.local")
    return RepositorioSupabase(config.supabase_url, config.supabase_chave)


def test_extracao_de_ponta_a_ponta_no_superrh_dev(repositorio):
    c = repositorio._c
    marca = uuid.uuid4().hex[:8]
    candidato = c.table("candidates").insert(
        {"full_name": f"Integração F7 {marca} (Fictício)", "email": f"integracao.f7.{marca}@teste.invalid"}
    ).execute().data[0]
    chave = f"{candidato['id']}/{uuid.uuid4()}.pdf"
    pdf = documentos.pdf_com_texto()
    try:
        c.storage.from_(BUCKET).upload(chave, pdf, {"content-type": "application/pdf"})
        curriculo = c.table("resumes").insert(
            {
                "candidate_id": candidato["id"],
                "channel": "email",
                "source_reference": "teste de integração",
                "original_filename": "curriculo-ficticio.pdf",
                "mime_type": "application/pdf",
                "file_size_bytes": len(pdf),
                "file_sha256": hashlib.sha256(pdf).hexdigest(),
                "storage_provider": "supabase_storage",
                "storage_key": chave,
                "stored_at": datetime.now(UTC).isoformat(),
                "processing_status": "armazenado",
                "is_current": True,
            }
        ).execute().data[0]

        # O gatilho já pôs o currículo na fila; passa este pedido à frente dos outros.
        job = c.table("ai_jobs").select("id").eq("resume_id", curriculo["id"]).single().execute().data
        c.table("ai_jobs").update({"run_after": "2000-01-01T00:00:00Z"}).eq("id", job["id"]).execute()

        provedor = ProvedorFalso([EXTRACAO])
        assert Trabalhador(repositorio, provedor).processar_um()

        final = c.table("ai_jobs").select("status, analysis_id, error_message").eq("id", job["id"]).single().execute().data
        assert final["status"] == "concluido", final["error_message"]
        analise = c.table("ai_analyses").select("status, model, result").eq("id", final["analysis_id"]).single().execute().data
        assert analise["status"] == "sucesso" and analise["model"] == "falso/teste"
        assert analise["result"]["leitura"]["metodo"] == "texto_pdf"
        assert "Operadora de caixa" in provedor.pedidos[0]["partes"][0].conteudo
        assert c.table("resumes").select("processing_status").eq("id", curriculo["id"]).single().execute().data == {
            "processing_status": "analisado"
        }
        etapas = c.table("document_processing").select("step, status").eq("resume_id", curriculo["id"]).execute().data
        assert {(e["step"], e["status"]) for e in etapas} == {("leitura", "processado"), ("extracao_ia", "analisado")}
    finally:
        c.storage.from_(BUCKET).remove([chave])
        c.table("candidates").delete().eq("id", candidato["id"]).execute()  # leva currículo, fila e análises


def test_recebimento_por_email_de_ponta_a_ponta_no_superrh_dev(repositorio):
    """Mensagem fictícia → Storage (entrada/) → fila → leitura → candidato novo → arquivo na pasta dele."""
    from superrh.recebimento import Anexo, receber

    c = repositorio._c
    marca = uuid.uuid4().hex[:8]
    email = f"integracao.f8.{marca}@teste.invalid"
    pdf = documentos.pdf_com_texto() + f"\n% {marca}".encode()  # conteúdo único: não colide com outros testes
    extracao = EXTRACAO | {
        "nome": {"valor": f"Integração F8 {marca} (Fictício)", "confianca": "encontrado"},
        "email": {"valor": None, "confianca": "nao_identificado"},  # usa o e-mail do remetente
        "telefone": {"valor": None, "confianca": "nao_identificado"},
    }
    mensagens = [f"<f8-{marca}-1@teste.invalid>", f"<f8-{marca}-2@teste.invalid>"]
    chaves: list[str] = []
    candidato_id = None
    try:
        primeira = receber(repositorio, canal="email", id_externo=mensagens[0], remetente=f"Integração <{email}>",
                           assunto="Currículo (fictício)", recebido_em=None,
                           anexos=[Anexo("curriculo.pdf", pdf), Anexo("foto.gif", b"GIF89a....")])
        assert [i["situacao"] for i in primeira["itens"]] == ["registrado", "rejeitado"]
        resume_id = primeira["itens"][0]["curriculo_id"]
        curriculo = c.table("resumes").select("storage_key, candidate_id").eq("id", resume_id).single().execute().data
        assert curriculo["candidate_id"] is None and curriculo["storage_key"].startswith("entrada/")
        chaves.append(curriculo["storage_key"])

        job = c.table("ai_jobs").select("id").eq("resume_id", resume_id).single().execute().data
        c.table("ai_jobs").update({"run_after": "2000-01-01T00:00:00Z"}).eq("id", job["id"]).execute()
        assert Trabalhador(repositorio, ProvedorFalso([extracao])).processar_um()

        final = c.table("ai_jobs").select("status, error_message").eq("id", job["id"]).single().execute().data
        assert final["status"] == "concluido", final["error_message"]
        curriculo = c.table("resumes").select("storage_key, candidate_id, is_current, processing_status") \
            .eq("id", resume_id).single().execute().data
        candidato_id = curriculo["candidate_id"]
        chaves.append(curriculo["storage_key"])
        candidato = c.table("candidates").select("email, registered_channel").eq("id", candidato_id).single().execute().data
        assert candidato == {"email": email, "registered_channel": "email"}
        assert curriculo["is_current"] and curriculo["processing_status"] == "analisado"
        assert curriculo["storage_key"] == f"{candidato_id}/{resume_id}.pdf"
        assert c.storage.from_(BUCKET).download(curriculo["storage_key"]) == pdf
        etapas = {e["step"] for e in c.table("document_processing").select("step").eq("resume_id", resume_id).execute().data}
        assert {"recebimento", "leitura", "extracao_ia", "identificacao"} <= etapas

        # O mesmo arquivo de novo, em outra mensagem: descartado, sem leitura e sem sobra no Storage.
        segunda = receber(repositorio, canal="email", id_externo=mensagens[1], remetente=email, assunto=None,
                          recebido_em=None, anexos=[Anexo("de-novo.pdf", pdf)])
        assert segunda["itens"][0]["situacao"] == "duplicado"
        assert c.table("ai_jobs").select("id").eq("resume_id", segunda["itens"][0]["curriculo_id"]).execute().data == []
        assert c.storage.from_(BUCKET).list("entrada", {"search": chaves[0].split("/")[1]}) == []
    finally:
        if chaves:
            c.storage.from_(BUCKET).remove(chaves)
        ids = [m["id"] for m in c.table("inbound_messages").select("id").in_("external_id", mensagens).execute().data]
        if ids:
            c.table("resumes").delete().in_("inbound_message_id", ids).execute()
            c.table("inbound_messages").delete().in_("id", ids).execute()
        if candidato_id:
            c.table("candidates").delete().eq("id", candidato_id).execute()
