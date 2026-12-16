"""Servidor do serviço de processamento.

- Trabalha a fila de análises em segundo plano (Fase 7, D-50).
- Recebe as mensagens entregues pelo n8n em POST /recebimentos (Fase 8, D-51).
- GET /saude mostra se está ligado.

    uv run uvicorn superrh.app:app --host 127.0.0.1 --port 8000

Sem chave de IA o serviço liga mesmo assim: recebe e guarda os currículos, e a
leitura fica na fila até a chave ser configurada.
"""

import asyncio
import base64
import binascii
import hmac
import logging
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Annotated

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from pydantic import BaseModel, Field

from .config import Config, carregar
from .provedores import Provedor, criar_provedor
from .recebimento import LIMITE_ARQUIVO, MAXIMO_ANEXOS, Anexo, RecebimentoInvalido, receber
from .repositorio import Repositorio, RepositorioSupabase
from .trabalhador import Trabalhador

log = logging.getLogger("superrh.app")


async def _laco(trabalhador: Trabalhador, intervalo: float, estado: dict) -> None:
    while True:
        try:
            processou = await asyncio.to_thread(trabalhador.processar_um)
            estado["ultimo_ciclo"] = datetime.now(UTC).isoformat()
            if processou:
                estado["processados"] += 1
                continue
        except Exception:  # falha ao falar com o banco: espera e tenta de novo
            log.exception("Falha no ciclo da fila")
            estado["ultimo_erro"] = datetime.now(UTC).isoformat()
        await asyncio.sleep(intervalo)


class AnexoJson(BaseModel):
    nome: str | None = Field(default=None, max_length=500)
    conteudo_base64: str


class MensagemJson(BaseModel):
    """Formato enviado pelo fluxo do n8n (automacoes/n8n): a mensagem inteira, anexos em base64."""

    canal: str
    id_externo: str
    remetente: str | None = None
    assunto: str | None = None
    recebido_em: str | None = None
    texto: str | None = Field(default=None, max_length=200_000)  # corpo do e-mail (formulário, D-68)
    anexos: list[AnexoJson] = Field(default_factory=list, max_length=MAXIMO_ANEXOS)


def criar_app(
    config: Config | None = None,
    repositorio: Repositorio | None = None,
    provedor: Provedor | None = None,
    iniciar_fila: bool = True,
) -> FastAPI:
    estado = {"iniciado_em": None, "ultimo_ciclo": None, "processados": 0, "ultimo_erro": None, "ia": None}

    @asynccontextmanager
    async def ciclo_de_vida(app: FastAPI):
        logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
        cfg = config or carregar()
        repo = repositorio or RepositorioSupabase(cfg.supabase_url, cfg.supabase_chave)
        app.state.config, app.state.repo = cfg, repo
        estado["iniciado_em"] = datetime.now(UTC).isoformat()

        ia = provedor
        if ia is None:
            try:
                ia = criar_provedor(cfg)
            except Exception as erro:  # chave ausente, fornecedor desconhecido etc.
                estado["ia"] = f"indisponível: {erro}"
                log.warning("IA indisponível (%s). Recebimento ligado; a leitura espera na fila.", erro)
        tarefa = None
        if ia is not None:
            estado["ia"] = ia.nome
            if iniciar_fila:
                tarefa = asyncio.create_task(_laco(Trabalhador(repo, ia), cfg.intervalo_fila, estado))
        if not cfg.recebimento_token:
            log.warning("RECEBIMENTO_TOKEN não configurado: POST /recebimentos fica desligado.")
        log.info("Serviço de processamento ligado (IA: %s)", estado["ia"])
        try:
            yield
        finally:
            if tarefa:
                tarefa.cancel()

    app = FastAPI(title="SuperRH — processamento", lifespan=ciclo_de_vida, docs_url=None, redoc_url=None, openapi_url=None)

    @app.get("/saude")
    def saude() -> dict:
        return {"status": "ok", "recebimento": bool(app.state.config.recebimento_token), **estado}

    def conferir_token(authorization: str | None) -> None:
        token = app.state.config.recebimento_token
        if not token:
            raise HTTPException(503, "Recebimento desligado: configure RECEBIMENTO_TOKEN.")
        if not authorization or not hmac.compare_digest(authorization.encode(), f"Bearer {token}".encode()):
            raise HTTPException(401, "Token inválido.")

    async def processar(dados: dict, anexos: list[Anexo]) -> dict:
        try:
            return await asyncio.to_thread(receber, app.state.repo, anexos=anexos, **dados)
        except RecebimentoInvalido as erro:
            raise HTTPException(422, str(erro)) from erro

    @app.post("/recebimentos/json")
    async def recebimentos_json(mensagem: MensagemJson, authorization: Annotated[str | None, Header()] = None) -> dict:
        conferir_token(authorization)
        anexos = []
        for anexo in mensagem.anexos:
            if len(anexo.conteudo_base64) > (LIMITE_ARQUIVO + 3) * 4 // 3 + 4:
                dados = b"0" * (LIMITE_ARQUIVO + 1)  # grande demais: vira "maior que 10 MB" sem decodificar
            else:
                try:
                    dados = base64.b64decode(anexo.conteudo_base64, validate=True)
                except (binascii.Error, ValueError) as erro:
                    raise HTTPException(422, "Anexo com base64 inválido.") from erro
            anexos.append(Anexo(nome=anexo.nome, dados=dados))
        campos = mensagem.model_dump(exclude={"anexos"})
        return await processar(campos, anexos)

    @app.post("/recebimentos")
    async def recebimentos(
        canal: Annotated[str, Form()],
        id_externo: Annotated[str, Form()],
        remetente: Annotated[str | None, Form()] = None,
        assunto: Annotated[str | None, Form()] = None,
        recebido_em: Annotated[str | None, Form()] = None,
        texto: Annotated[str | None, Form()] = None,
        arquivos: Annotated[list[UploadFile] | None, File()] = None,
        authorization: Annotated[str | None, Header()] = None,
    ) -> dict:
        conferir_token(authorization)
        anexos = []
        for arquivo in arquivos or []:
            dados = await arquivo.read(LIMITE_ARQUIVO + 1)  # nunca lê mais que o limite
            anexos.append(Anexo(nome=arquivo.filename, dados=dados))
        campos = {"canal": canal, "id_externo": id_externo, "remetente": remetente, "assunto": assunto,
                  "recebido_em": recebido_em, "texto": texto}
        return await processar(campos, anexos)

    return app


app = criar_app()
