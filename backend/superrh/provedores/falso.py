"""Fornecedor de mentira para testes: devolve respostas prontas e guarda os pedidos."""

from collections.abc import Callable

from .base import ErroIA, Parte


class ProvedorFalso:
    def __init__(self, respostas: Callable[[str, list[Parte], dict], dict] | list[dict | ErroIA]):
        self._respostas = respostas
        self.pedidos: list[dict] = []

    @property
    def nome(self) -> str:
        return "falso/teste"

    def gerar_json(self, *, sistema: str, partes: list[Parte], schema: dict) -> dict:
        self.pedidos.append({"sistema": sistema, "partes": partes, "schema": schema})
        if callable(self._respostas):
            return self._respostas(sistema, partes, schema)
        resposta = self._respostas.pop(0)
        if isinstance(resposta, ErroIA):
            raise resposta
        return resposta
