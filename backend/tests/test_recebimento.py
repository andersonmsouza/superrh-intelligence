"""Recebimento automático (Fase 8): conferência dos anexos, rota protegida e ligação ao candidato."""

import pytest
from fastapi.testclient import TestClient

from superrh.app import criar_app
from superrh.config import Config
from superrh.leitura import DOCX, JPEG, PDF, PNG, detectar_tipo
from superrh.provedores.falso import ProvedorFalso
from superrh.recebimento import LIMITE_ARQUIVO, Anexo, RecebimentoInvalido, receber
from superrh.trabalhador import Trabalhador

from . import documentos
from .memoria import RepositorioMemoria
from .test_trabalhador import EXTRACAO

TOKEN = "token-de-teste"


def config(token=TOKEN):
    return Config(supabase_url="", supabase_chave="", ia_provedor="gemini", gemini_api_key="", gemini_modelo="x",
                  anthropic_api_key=None, claude_modelo="x", intervalo_fila=1, recebimento_token=token)


def mensagem(repo, anexos, id_externo="<m1@teste.invalid>"):
    return receber(repo, canal="email", id_externo=id_externo, remetente="Maria <maria@teste.invalid>",
                   assunto="Currículo", recebido_em="2026-12-13T10:00:00Z", anexos=anexos)


def test_tipo_vem_do_conteudo_e_nao_do_nome():
    assert detectar_tipo(documentos.pdf_com_texto()) == PDF
    assert detectar_tipo(documentos.docx()) == DOCX
    assert detectar_tipo(documentos.imagem("PNG")) == PNG
    assert detectar_tipo(documentos.imagem("JPEG")) == JPEG
    assert detectar_tipo(b"GIF89a....") is None
    assert detectar_tipo(b"PK\x03\x04qualquer zip") is None


def test_anexos_aceitos_sao_guardados_na_entrada_e_os_outros_rejeitados_com_motivo():
    repo = RepositorioMemoria()
    resultado = mensagem(repo, [
        Anexo("C:\\Users\\x\\curriculo.pdf", documentos.pdf_com_texto()),
        Anexo("foto.gif", b"GIF89a...."),
        Anexo("vazio.pdf", b""),
        Anexo("enorme.pdf", b"%PDF-" + b"0" * LIMITE_ARQUIVO),
    ])
    situacoes = [(i["arquivo"], i["situacao"]) for i in resultado["itens"]]
    assert situacoes == [("curriculo.pdf", "registrado"), ("foto.gif", "rejeitado"),
                         ("vazio.pdf", "rejeitado"), ("enorme.pdf", "rejeitado")]
    assert [i.get("motivo") for i in resultado["itens"][1:]] == [
        "Formato não aceito. Aceitos: PDF, DOCX, JPG e PNG.", "Arquivo vazio.", "Arquivo maior que 10 MB."]
    guardado = repo.anexos[0]
    assert guardado["chave"].startswith("entrada/") and guardado["chave"].endswith(".pdf")
    assert guardado["mime"] == PDF and len(guardado["sha256"]) == 64
    assert list(repo.arquivos) == [guardado["chave"]]  # só o aceito foi para o Storage


def test_mensagem_sem_anexo_fica_para_revisao():
    repo = RepositorioMemoria()
    resultado = mensagem(repo, [])
    assert resultado["itens"][0]["situacao"] == "sem_documento"
    assert repo.anexos[0]["motivo"].startswith("Mensagem sem anexo")


def test_reenvio_da_mesma_mensagem_nao_duplica_nada():
    repo = RepositorioMemoria()
    mensagem(repo, [Anexo("a.pdf", documentos.pdf_com_texto())])
    segunda = mensagem(repo, [Anexo("a.pdf", documentos.pdf_com_texto())])
    assert segunda["ja_recebida"] is True and segunda["itens"] == []
    assert len(repo.anexos) == 1


def test_arquivo_identico_e_descartado_do_storage():
    repo = RepositorioMemoria()
    pdf = documentos.pdf_com_texto()
    mensagem(repo, [Anexo("a.pdf", pdf)], "<m1>")
    resultado = mensagem(repo, [Anexo("de-novo.pdf", pdf)], "<m2>")
    assert resultado["itens"][0]["situacao"] == "duplicado"
    assert repo.apagados == [repo.anexos[1]["chave"]]
    assert len(repo.arquivos) == 1


@pytest.mark.parametrize("campos, motivo", [
    ({"canal": "upload"}, "Canal inválido"),
    ({"id_externo": "  "}, "identificador"),
])
def test_dados_da_mensagem_invalidos(campos, motivo):
    base = {"canal": "email", "id_externo": "<m>", "remetente": None, "assunto": None, "recebido_em": None, "anexos": []}
    with pytest.raises(RecebimentoInvalido, match=motivo):
        receber(RepositorioMemoria(), **(base | campos))


# Rota HTTP --------------------------------------------------------------------
def cliente(token=TOKEN, repo=None):
    app = criar_app(config=config(token), repositorio=repo or RepositorioMemoria(),
                    provedor=ProvedorFalso([]), iniciar_fila=False)
    return TestClient(app)


def test_rota_exige_token():
    with cliente() as c:
        dados = {"canal": "email", "id_externo": "<m>"}
        assert c.post("/recebimentos", data=dados).status_code == 401
        assert c.post("/recebimentos", data=dados, headers={"Authorization": "Bearer errado"}).status_code == 401
    with cliente(token="") as c:
        assert c.post("/recebimentos", data=dados, headers={"Authorization": "Bearer "}).status_code == 503


def test_rota_recebe_multipart_do_n8n():
    repo = RepositorioMemoria()
    with cliente(repo=repo) as c:
        resposta = c.post(
            "/recebimentos",
            headers={"Authorization": f"Bearer {TOKEN}"},
            data={"canal": "email", "id_externo": "<m9@teste.invalid>", "remetente": "a@teste.invalid", "assunto": "CV"},
            files=[("arquivos", ("cv.docx", documentos.docx(), "application/octet-stream")),
                   ("arquivos", ("foto.png", documentos.imagem("PNG"), "image/png"))],
        )
        assert resposta.status_code == 200, resposta.text
        assert [i["situacao"] for i in resposta.json()["itens"]] == ["registrado", "registrado"]
        assert [a["mime"] for a in repo.anexos] == [DOCX, PNG]
        assert c.post("/recebimentos", headers={"Authorization": f"Bearer {TOKEN}"},
                      data={"canal": "sms", "id_externo": "x"}).status_code == 422
        assert c.get("/saude").json()["recebimento"] is True


def test_servico_liga_sem_chave_de_ia():
    app = criar_app(config=config(), repositorio=RepositorioMemoria(), iniciar_fila=False)
    with TestClient(app) as c:
        saude = c.get("/saude").json()
        assert saude["ia"].startswith("indisponível") and "GEMINI_API_KEY" in saude["ia"]


# Ligação ao candidato depois da leitura (D-53) ----------------------------------
def recebido():
    repo = RepositorioMemoria()
    repo.curriculos["cv9"] = {"id": "cv9", "candidate_id": None, "inbound_message_id": "msg1", "mime_type": PDF,
                              "storage_key": "entrada/cv9.pdf", "is_current": False, "processing_status": "armazenado"}
    repo.arquivos["entrada/cv9.pdf"] = documentos.pdf_com_texto()
    repo.novo_job(analysis_type="extracao", resume_id="cv9")
    return repo


def test_depois_da_leitura_liga_ao_candidato_e_move_o_arquivo():
    repo = recebido()
    assert Trabalhador(repo, ProvedorFalso([EXTRACAO])).processar_um()
    assert repo.ligacoes[0] | {"resume_id": "cv9"} == {
        "resume_id": "cv9", "nome": "Maria Fictícia da Silva (Fictício)", "email": "maria.ficticia@example.com",
        "telefone": "(61) 90000-0000", "regiao": "Samambaia - DF", "cargo": "Operadora de caixa"}
    assert repo.curriculos["cv9"]["storage_key"] == "cand-novo/cv9.pdf"
    assert "cand-novo/cv9.pdf" in repo.arquivos and "entrada/cv9.pdf" not in repo.arquivos
    assert repo.curriculos["cv9"]["processing_status"] == "analisado"
    assert repo.jobs[0]["status"] == "concluido"


def test_candidato_que_ja_tinha_o_arquivo_descarta_o_recebido():
    repo = recebido()
    repo.resposta_ligacao = {"outcome": "duplicado", "candidate_id": "cand1"}
    Trabalhador(repo, ProvedorFalso([EXTRACAO])).processar_um()
    assert repo.apagados == ["entrada/cv9.pdf"]
    assert repo.curriculos["cv9"]["processing_status"] == "rejeitado"
    assert repo.jobs[0]["status"] == "concluido"


def test_sem_identificacao_vira_erro_para_revisao_manual():
    repo = recebido()
    repo.resposta_ligacao = {"outcome": "sem_identificacao", "candidate_id": None}
    Trabalhador(repo, ProvedorFalso([EXTRACAO])).processar_um()
    assert repo.jobs[0]["status"] == "erro"
    assert "não foi possível identificar o candidato" in repo.jobs[0]["error_message"].lower()
    assert repo.curriculos["cv9"]["processing_status"] == "erro"


def test_curriculo_do_envio_manual_nao_passa_pela_ligacao():
    repo = recebido()
    repo.curriculos["cv9"] |= {"candidate_id": "cand1", "inbound_message_id": None}
    Trabalhador(repo, ProvedorFalso([EXTRACAO])).processar_um()
    assert not repo.__dict__.get("ligacoes")


def test_imagens_pequenas_de_assinatura_sao_ignoradas():
    from PIL import Image
    import io

    logo = io.BytesIO()
    Image.new("RGB", (40, 40), "red").save(logo, format="PNG")
    repo = RepositorioMemoria()
    resultado = mensagem(repo, [Anexo("logo.png", logo.getvalue()), Anexo("cv.pdf", documentos.pdf_com_texto())])
    assert [i["arquivo"] for i in resultado["itens"]] == ["cv.pdf"]

    so_logo = mensagem(RepositorioMemoria(), [Anexo("logo.png", logo.getvalue())])
    assert so_logo["itens"][0]["situacao"] == "sem_documento"
    assert "imagens pequenas" in so_logo["itens"][0]["motivo"]


def test_rota_json_do_fluxo_do_n8n():
    import base64

    repo = RepositorioMemoria()
    with cliente(repo=repo) as c:
        cabecalho = {"Authorization": f"Bearer {TOKEN}"}
        corpo = {
            "canal": "email", "id_externo": "<j1@teste.invalid>", "remetente": "Maria <m@teste.invalid>",
            "assunto": "CV", "recebido_em": "2026-12-13T10:00:00.000Z",
            "anexos": [{"nome": "cv.pdf", "conteudo_base64": base64.b64encode(documentos.pdf_com_texto()).decode()}],
        }
        resposta = c.post("/recebimentos/json", json=corpo, headers=cabecalho)
        assert resposta.status_code == 200, resposta.text
        from superrh.formulario import FIM, INICIO

        formulario = corpo | {"id_externo": "<j4>", "texto": f"{INICIO}\nNome: Ana (Fictício)\nRegião: Gama\n{FIM}"}
        assert c.post("/recebimentos/json", json=formulario, headers=cabecalho).status_code == 200
        assert repo.mensagens[("email", "<j4>")]["formulario"]["nome"] == "Ana (Fictício)"
        assert resposta.json()["itens"][0]["situacao"] == "registrado"
        assert c.post("/recebimentos/json", json=corpo).status_code == 401
        invalido = corpo | {"id_externo": "<j2>", "anexos": [{"nome": "x.pdf", "conteudo_base64": "não é base64!"}]}
        assert c.post("/recebimentos/json", json=invalido, headers=cabecalho).status_code == 422
        muitos = corpo | {"id_externo": "<j3>", "anexos": corpo["anexos"] * 11}
        assert c.post("/recebimentos/json", json=muitos, headers=cabecalho).status_code == 422
