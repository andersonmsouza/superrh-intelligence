"""Formulário de envio de currículo (D-68): leitura do bloco de dados no corpo do e-mail."""

from superrh.formulario import FIM, INICIO, ler_formulario
from superrh.recebimento import Anexo, receber

from . import documentos
from .memoria import RepositorioMemoria

BLOCO = f"""Novo currículo enviado pelo formulário.

{INICIO}
Nome:   Maria   da Silva (Fictício)
Telefone: (61) 99999-0000
Região: Sol Nascente/Pôr do Sol
Consentimento: sim
Aviso: provisorio-1
Enviado em: 2026-12-16T12:00:00.000Z
Campo estranho: ignorado
{FIM}
"""


def test_le_os_dados_do_formulario():
    assert ler_formulario(BLOCO) == {
        "nome": "Maria da Silva (Fictício)",
        "telefone": "(61) 99999-0000",
        "regiao": "Sol Nascente/Pôr do Sol",
        "consentimento": True,
        "aviso": "provisorio-1",
        "enviado_em": "2026-12-16T12:00:00.000Z",
    }


def test_email_comum_nao_e_formulario():
    assert ler_formulario(None) is None
    assert ler_formulario("Olá, segue meu currículo.") is None
    assert ler_formulario(f"{INICIO}\nNome: Sem fim") is None
    assert ler_formulario(f"{INICIO}\nRegião: Gama\n{FIM}") is None  # sem nome nem telefone


def test_campos_longos_sao_cortados_e_consentimento_ausente_e_falso():
    dados = ler_formulario(f"{INICIO}\nNome: {'a' * 500}\n{FIM}")
    assert len(dados["nome"]) == 200
    assert dados["consentimento"] is False


def test_recebimento_guarda_os_dados_do_formulario_so_no_canal_email():
    repo = RepositorioMemoria()
    pdf = documentos.pdf_com_texto()
    receber(repo, canal="email", id_externo="<f1>", remetente="caixa@teste.invalid", assunto="[Formulário SuperRH]",
            recebido_em=None, anexos=[Anexo("cv.pdf", pdf)], texto=BLOCO)
    receber(repo, canal="whatsapp", id_externo="wa-1", remetente="5561", assunto=None,
            recebido_em=None, anexos=[], texto=BLOCO)
    assert repo.mensagens[("email", "<f1>")]["formulario"]["regiao"] == "Sol Nascente/Pôr do Sol"
    assert repo.mensagens[("whatsapp", "wa-1")]["formulario"] is None
