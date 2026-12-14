"""Leitura de currículos (7.3 a 7.5): PDF, DOCX, JPG e PNG (D-07).

PDF com texto e DOCX viram texto aqui mesmo (menos dados enviados ao modelo).
PDF escaneado e imagens vão como arquivo: o modelo de IA faz a leitura (OCR).
"""

import io
import zipfile
from dataclasses import dataclass

from docx import Document
from pypdf import PdfReader
from pypdf.errors import PdfReadError

from .provedores import ErroDefinitivo

PDF = "application/pdf"
DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
JPEG = "image/jpeg"
PNG = "image/png"

MINIMO_TEXTO_PDF = 200  # abaixo disso, o PDF é tratado como escaneado
MAXIMO_TEXTO = 100_000


@dataclass(frozen=True)
class Documento:
    metodo: str  # texto_pdf | texto_docx | pdf_escaneado | imagem
    texto: str | None = None
    arquivo: bytes | None = None
    mime: str | None = None


def _assinatura_confere(dados: bytes, mime: str) -> bool:
    if mime == PDF:
        return dados.startswith(b"%PDF-")
    if mime == DOCX:
        return dados.startswith(b"PK\x03\x04")
    if mime == JPEG:
        return dados.startswith(b"\xff\xd8\xff")
    if mime == PNG:
        return dados.startswith(b"\x89PNG\r\n\x1a\n")
    return False


def _limpar(texto: str) -> str:
    linhas = (" ".join(linha.split()) for linha in texto.splitlines())
    return "\n".join(linha for linha in linhas if linha)


def _ler_pdf(dados: bytes) -> Documento:
    try:
        leitor = PdfReader(io.BytesIO(dados))
        if leitor.is_encrypted:
            raise ErroDefinitivo("O PDF está protegido por senha.")
        texto = _limpar("\n".join(pagina.extract_text() or "" for pagina in leitor.pages))
    except PdfReadError as erro:
        raise ErroDefinitivo("O PDF está corrompido ou não pôde ser lido.") from erro
    if len(texto) >= MINIMO_TEXTO_PDF:
        return Documento(metodo="texto_pdf", texto=texto)
    return Documento(metodo="pdf_escaneado", arquivo=dados, mime=PDF)


def _ler_docx(dados: bytes) -> Documento:
    try:
        documento = Document(io.BytesIO(dados))
    except (zipfile.BadZipFile, KeyError, ValueError) as erro:
        raise ErroDefinitivo("O DOCX está corrompido ou não pôde ser lido.") from erro
    partes = [p.text for p in documento.paragraphs]
    for tabela in documento.tables:
        for linha in tabela.rows:
            partes.append(" | ".join(celula.text for celula in linha.cells))
    texto = _limpar("\n".join(partes))
    if not texto:
        raise ErroDefinitivo("O DOCX não tem texto.")
    return Documento(metodo="texto_docx", texto=texto)


def ler(dados: bytes, mime: str) -> Documento:
    if not dados:
        raise ErroDefinitivo("O arquivo está vazio.")
    if not _assinatura_confere(dados, mime):
        raise ErroDefinitivo("O conteúdo do arquivo não corresponde ao formato informado.")
    if mime == PDF:
        documento = _ler_pdf(dados)
    elif mime == DOCX:
        documento = _ler_docx(dados)
    else:
        documento = Documento(metodo="imagem", arquivo=dados, mime=mime)
    if documento.texto and len(documento.texto) > MAXIMO_TEXTO:
        raise ErroDefinitivo("O documento é longo demais para um currículo.")
    return documento


EXTENSOES = {PDF: ".pdf", DOCX: ".docx", JPEG: ".jpg", PNG: ".png"}


def detectar_tipo(dados: bytes) -> str | None:
    """Tipo do arquivo pelo conteúdo (primeiros bytes), nunca pelo nome ou pelo que o remetente declarou."""
    if dados.startswith(b"%PDF-"):
        return PDF
    if dados.startswith(b"\xff\xd8\xff"):
        return JPEG
    if dados.startswith(b"\x89PNG\r\n\x1a\n"):
        return PNG
    if dados.startswith(b"PK\x03\x04"):
        try:
            with zipfile.ZipFile(io.BytesIO(dados)) as pacote:
                if "word/document.xml" in pacote.namelist():
                    return DOCX
        except zipfile.BadZipFile:
            return None
    return None
