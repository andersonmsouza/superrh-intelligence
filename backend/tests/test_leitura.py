import pytest

from superrh.leitura import DOCX, JPEG, PDF, PNG, ler
from superrh.provedores import ErroDefinitivo

from . import documentos


def test_pdf_com_texto_vira_texto():
    doc = ler(documentos.pdf_com_texto(), PDF)
    assert doc.metodo == "texto_pdf"
    assert "Operadora de caixa" in doc.texto
    assert doc.arquivo is None


def test_pdf_escaneado_vai_como_arquivo_para_o_modelo_ler():
    dados = documentos.pdf_escaneado()
    doc = ler(dados, PDF)
    assert doc.metodo == "pdf_escaneado"
    assert doc.arquivo == dados and doc.mime == PDF


def test_docx_inclui_paragrafos_e_tabelas():
    doc = ler(documentos.docx(), DOCX)
    assert doc.metodo == "texto_docx"
    assert "Mercado Exemplo" in doc.texto
    assert "Competências | comunicação, trabalho em equipe" in doc.texto


@pytest.mark.parametrize(("formato", "mime"), [("PNG", PNG), ("JPEG", JPEG)])
def test_imagens_vao_como_arquivo(formato, mime):
    dados = documentos.imagem(formato)
    doc = ler(dados, mime)
    assert doc.metodo == "imagem" and doc.arquivo == dados and doc.mime == mime


@pytest.mark.parametrize(
    ("dados", "mime", "mensagem"),
    [
        (b"", PDF, "vazio"),
        (b"nao sou pdf", PDF, "não corresponde"),
        (documentos.imagem("PNG"), PDF, "não corresponde"),
        (b"%PDF-1.4 lixo", PDF, "corrompido"),
        (documentos.docx_vazio(), DOCX, "não tem texto"),
    ],
)
def test_arquivos_invalidos_sao_recusados_com_mensagem_clara(dados, mime, mensagem):
    with pytest.raises(ErroDefinitivo, match=mensagem):
        ler(dados, mime)
