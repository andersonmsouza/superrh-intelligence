"""Contrato comum dos fornecedores de IA (camada trocável, §6.4, D-47)."""

from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class Texto:
    conteudo: str


@dataclass(frozen=True)
class Arquivo:
    """Documento enviado ao modelo como arquivo (PDF escaneado ou imagem: o modelo faz a leitura/OCR)."""

    dados: bytes
    mime: str


Parte = Texto | Arquivo


class ErroIA(Exception):
    """Falha ao chamar o fornecedor. A mensagem é mostrada no painel: sem detalhes internos."""


class ErroTemporario(ErroIA):
    """Vale tentar de novo (limite de uso, instabilidade, rede)."""


class ErroDefinitivo(ErroIA):
    """Tentar de novo não resolve (configuração, arquivo, recusa)."""


class Provedor(Protocol):
    @property
    def nome(self) -> str:
        """Fornecedor e modelo, gravados em cada análise (ex.: gemini/gemini-2.5-flash)."""
        ...

    def gerar_json(self, *, sistema: str, partes: list[Parte], schema: dict) -> dict:
        """Pede ao modelo uma resposta no formato do schema e devolve o JSON."""
        ...
