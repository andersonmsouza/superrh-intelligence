"""Claude (Anthropic): pronto para a apresentação do projeto (D-47).

Saída estruturada por JSON Schema (output_config.format) e, em caso de recusa
por política, nova tentativa automática em outro modelo do servidor
(server-side fallback, modo "default").
"""

import base64
import json

import anthropic

from .base import Arquivo, ErroDefinitivo, ErroTemporario, Parte


class ProvedorClaude:
    def __init__(self, *, modelo: str, chave: str | None = None):
        # Sem chave explícita, o SDK usa ANTHROPIC_API_KEY ou o login do `ant auth login`.
        self._cliente = anthropic.Anthropic(api_key=chave) if chave else anthropic.Anthropic()
        self._modelo = modelo

    @property
    def nome(self) -> str:
        return f"claude/{self._modelo}"

    def gerar_json(self, *, sistema: str, partes: list[Parte], schema: dict) -> dict:
        blocos = []
        for parte in partes:
            if isinstance(parte, Arquivo):
                dados = base64.standard_b64encode(parte.dados).decode("ascii")
                tipo = "document" if parte.mime == "application/pdf" else "image"
                blocos.append({"type": tipo, "source": {"type": "base64", "media_type": parte.mime, "data": dados}})
            else:
                blocos.append({"type": "text", "text": parte.conteudo})
        try:
            resposta = self._cliente.beta.messages.create(
                model=self._modelo,
                max_tokens=16000,
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
                system=sistema,
                messages=[{"role": "user", "content": blocos}],
                output_config={"effort": "medium", "format": {"type": "json_schema", "schema": schema}},
            )
        except (anthropic.RateLimitError, anthropic.InternalServerError, anthropic.APIConnectionError) as erro:
            raise ErroTemporario("O Claude está indisponível ou no limite de uso. Nova tentativa em instantes.") from erro
        except anthropic.AuthenticationError as erro:
            raise ErroDefinitivo("Credencial do Claude recusada. Confira ANTHROPIC_API_KEY.") from erro
        except anthropic.NotFoundError as erro:
            raise ErroDefinitivo(f"Modelo {self._modelo} não encontrado no Claude.") from erro
        except anthropic.APIStatusError as erro:
            raise ErroDefinitivo("O Claude recusou o pedido.") from erro

        if resposta.stop_reason == "refusal":
            raise ErroDefinitivo("O modelo recusou analisar este documento.")
        if resposta.stop_reason == "max_tokens":
            raise ErroDefinitivo("A resposta do Claude ficou longa demais.")
        texto = next((b.text for b in resposta.content if b.type == "text"), None)
        if not texto:
            raise ErroDefinitivo("O Claude não devolveu resposta.")
        try:
            return json.loads(texto)
        except json.JSONDecodeError as erro:
            raise ErroTemporario("Resposta do Claude fora do formato.") from erro
