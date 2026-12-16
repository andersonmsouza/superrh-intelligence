"""Dados do formulário de envio de currículo (D-68).

O formulário público (app/enviar-curriculo) envia um e-mail para a caixa de
currículos com um bloco de texto padronizado no corpo. Aqui o bloco é lido; o
formato é o mesmo de lib/inbound/form.ts (mantenha os dois iguais).

    --- SuperRH: dados do formulário ---
    Nome: Maria da Silva
    Telefone: (61) 99999-0000
    Região: Samambaia
    Consentimento: sim
    Aviso: provisorio-1
    Enviado em: 2026-12-16T12:00:00.000Z
    --- fim dos dados do formulário ---
"""

import re

INICIO = "--- SuperRH: dados do formulário ---"
FIM = "--- fim dos dados do formulário ---"
LIMITE_TEXTO = 20_000

_CAMPOS = {
    "nome": ("nome", 200),
    "telefone": ("telefone", 40),
    "região": ("regiao", 200),
    "regiao": ("regiao", 200),
    "consentimento": ("consentimento", 10),
    "aviso": ("aviso", 40),
    "enviado em": ("enviado_em", 40),
}


def ler_formulario(texto: str | None) -> dict | None:
    """Devolve os dados do formulário, ou None quando o e-mail não veio dele."""
    if not texto:
        return None
    texto = texto[:LIMITE_TEXTO]
    inicio = texto.find(INICIO)
    if inicio < 0:
        return None
    fim = texto.find(FIM, inicio)
    if fim < 0:
        return None

    dados: dict = {}
    for linha in texto[inicio + len(INICIO):fim].splitlines():
        chave, separador, valor = linha.partition(":")
        campo = _CAMPOS.get(chave.strip().lower())
        if not separador or not campo:
            continue
        nome, limite = campo
        valor = re.sub(r"\s+", " ", valor).strip()[:limite]
        if valor:
            dados[nome] = valor

    if not dados.get("nome") and not dados.get("telefone"):
        return None
    dados["consentimento"] = dados.get("consentimento", "").lower() == "sim"
    return dados
