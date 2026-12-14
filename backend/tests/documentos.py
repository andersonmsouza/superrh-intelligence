"""Currículos FICTÍCIOS gerados para os testes, em todos os formatos aceitos (D-07, 7.19)."""

import io

from docx import Document
from fpdf import FPDF
from PIL import Image, ImageDraw

LINHAS = [
    "Maria Fictícia da Silva (Fictício)",
    "maria.ficticia@example.com | (61) 90000-0000 | Samambaia - DF",
    "Objetivo: Operadora de caixa",
    "Escolaridade: Ensino médio completo (2019)",
    "Experiência:",
    "Mercado Exemplo (fictício) - Operadora de caixa - 03/2021 a atual",
    "Atendimento ao cliente, fechamento de caixa, troco e organização do check-out.",
    "Padaria Modelo (fictícia) - Atendente - 01/2019 a 02/2021",
    "Cursos: Atendimento ao cliente (20h, 2020); Manipulação de alimentos (8h, 2022)",
    "Competências: comunicação, trabalho em equipe, pontualidade.",
    "Disponibilidade: fins de semana e feriados.",
]


def pdf_com_texto() -> bytes:
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("helvetica", size=11)
    for linha in LINHAS:
        pdf.multi_cell(0, 7, linha, new_x="LMARGIN", new_y="NEXT")
    return bytes(pdf.output())


def imagem(formato: str = "PNG") -> bytes:
    figura = Image.new("RGB", (900, 500), "white")
    desenho = ImageDraw.Draw(figura)
    for indice, linha in enumerate(LINHAS):
        desenho.text((20, 20 + indice * 40), linha, fill="black")
    saida = io.BytesIO()
    figura.save(saida, format=formato)
    return saida.getvalue()


def pdf_escaneado() -> bytes:
    """PDF só com uma imagem (como um currículo digitalizado): sem texto extraível."""
    pdf = FPDF()
    pdf.add_page()
    pdf.image(io.BytesIO(imagem("PNG")), x=10, y=10, w=190)
    return bytes(pdf.output())


def docx() -> bytes:
    documento = Document()
    for linha in LINHAS[:-2]:
        documento.add_paragraph(linha)
    tabela = documento.add_table(rows=1, cols=2)
    tabela.rows[0].cells[0].text = "Competências"
    tabela.rows[0].cells[1].text = "comunicação, trabalho em equipe"
    saida = io.BytesIO()
    documento.save(saida)
    return saida.getvalue()


def docx_vazio() -> bytes:
    saida = io.BytesIO()
    Document().save(saida)
    return saida.getvalue()
