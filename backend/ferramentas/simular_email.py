"""Simula o n8n entregando um e-mail FICTÍCIO ao serviço de processamento (Fase 8).

Serve para testar o recebimento sem a caixa de e-mail: o serviço precisa estar
ligado (npm run ia:servico). Usa o mesmo formato JSON do fluxo do n8n.

    uv run python -m ferramentas.simular_email            # PDF fictício
    uv run python -m ferramentas.simular_email --sem-anexo
    uv run python -m ferramentas.simular_email --salvar curriculo.pdf   # só salva o PDF fictício
"""

import argparse
import base64
import sys
import uuid
from datetime import UTC, datetime

import httpx

from superrh.config import carregar
from tests import documentos


def principal() -> int:
    argumentos = argparse.ArgumentParser(description=__doc__)
    argumentos.add_argument("--url", default="http://127.0.0.1:8000/recebimentos/json")
    argumentos.add_argument("--sem-anexo", action="store_true")
    argumentos.add_argument("--salvar", metavar="ARQUIVO", help="só grava o PDF fictício (para anexar num e-mail de teste)")
    opcoes = argumentos.parse_args()

    if opcoes.salvar:
        with open(opcoes.salvar, "wb") as arquivo:
            arquivo.write(documentos.pdf_com_texto())
        print(f"Currículo fictício salvo em {opcoes.salvar}")
        return 0

    token = carregar().recebimento_token
    if not token:
        print("Configure RECEBIMENTO_TOKEN em backend/.env.", file=sys.stderr)
        return 1
    marca = uuid.uuid4().hex[:8]
    anexos = [] if opcoes.sem_anexo else [
        {"nome": f"curriculo-ficticio-{marca}.pdf", "conteudo_base64": base64.b64encode(documentos.pdf_com_texto()).decode()}
    ]
    corpo = {
        "canal": "email",
        "id_externo": f"<simulacao-{marca}@teste.invalid>",
        "remetente": "Simulação SuperRH (Fictício) <simulacao@example.com>",
        "assunto": f"Currículo fictício ({marca})",
        "recebido_em": datetime.now(UTC).isoformat(),
        "anexos": anexos,
    }
    resposta = httpx.post(opcoes.url, json=corpo, headers={"Authorization": f"Bearer {token}"}, timeout=60)
    print(resposta.status_code, resposta.json())
    return 0 if resposta.is_success else 1


if __name__ == "__main__":
    raise SystemExit(principal())
