"""Google Gemini (camada gratuita em desenvolvimento, D-47).

Atenção: na camada gratuita o Google pode usar o conteúdo enviado. Só dados fictícios.
"""

import json

from google import genai
from google.genai import errors, types

from .base import Arquivo, ErroDefinitivo, ErroTemporario, Parte


class ProvedorGemini:
    def __init__(self, *, chave: str, modelo: str):
        if not chave:
            raise ErroDefinitivo("Chave do Gemini não configurada (GEMINI_API_KEY).")
        self._cliente = genai.Client(api_key=chave)
        self._modelo = modelo

    @property
    def nome(self) -> str:
        return f"gemini/{self._modelo}"

    def gerar_json(self, *, sistema: str, partes: list[Parte], schema: dict) -> dict:
        conteudo = [
            types.Part.from_bytes(data=p.dados, mime_type=p.mime) if isinstance(p, Arquivo) else p.conteudo
            for p in partes
        ]
        try:
            resposta = self._cliente.models.generate_content(
                model=self._modelo,
                contents=conteudo,
                config=types.GenerateContentConfig(
                    system_instruction=sistema,
                    response_mime_type="application/json",
                    response_json_schema=schema,
                    temperature=0.2,
                ),
            )
        except errors.ClientError as erro:
            if erro.code == 429:
                raise ErroTemporario("Limite de uso do Gemini atingido. Nova tentativa em instantes.") from erro
            if erro.code in (401, 403):
                raise ErroDefinitivo("Chave do Gemini recusada. Confira GEMINI_API_KEY.") from erro
            if erro.code == 404:
                raise ErroDefinitivo(f"Modelo {self._modelo} não encontrado no Gemini.") from erro
            raise ErroDefinitivo("O Gemini recusou o pedido.") from erro
        except errors.ServerError as erro:
            raise ErroTemporario("O Gemini está instável. Nova tentativa em instantes.") from erro
        except (OSError, TimeoutError) as erro:
            raise ErroTemporario("Falha de conexão com o Gemini.") from erro

        texto = resposta.text
        if not texto:
            raise ErroDefinitivo("O Gemini não devolveu resposta (conteúdo bloqueado ou vazio).")
        try:
            return json.loads(texto)
        except json.JSONDecodeError as erro:
            raise ErroTemporario("Resposta do Gemini fora do formato. Nova tentativa em instantes.") from erro
