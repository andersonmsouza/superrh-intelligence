"""Recebimento automático de currículos (Fase 8, D-51 a D-54).

O n8n entrega cada mensagem (e-mail agora; WhatsApp depois de P-07) em
`POST /recebimentos`. Aqui cada anexo é conferido pelo conteúdo, guardado no
Storage (pasta entrada/) e registrado. A leitura pela IA entra na fila sozinha;
depois dela, o trabalhador liga o currículo ao candidato (D-53).
"""

import hashlib
import logging
import uuid
from dataclasses import dataclass
from datetime import datetime

from .formulario import ler_formulario
from .leitura import EXTENSOES, JPEG, PNG, detectar_tipo
from .repositorio import Repositorio

log = logging.getLogger("superrh.recebimento")

CANAIS = ("email", "whatsapp")
LIMITE_ARQUIVO = 10 * 1024 * 1024  # igual ao limite do bucket (D-39)
MAXIMO_ANEXOS = 10
# Imagens menores que isto são logotipos e assinaturas de e-mail, não currículos.
MINIMO_IMAGEM = 20 * 1024

MOTIVO_SEM_ANEXO = "Mensagem sem anexo: revisar manualmente."
MOTIVO_SO_IMAGENS_PEQUENAS = "Só havia imagens pequenas (logotipo ou assinatura do e-mail): revisar manualmente."
MOTIVO_FORMATO = "Formato não aceito. Aceitos: PDF, DOCX, JPG e PNG."
MOTIVO_TAMANHO = "Arquivo maior que 10 MB."
MOTIVO_VAZIO = "Arquivo vazio."


class RecebimentoInvalido(ValueError):
    """Dados da mensagem inválidos (o n8n recebe 422 com o motivo)."""


@dataclass(frozen=True)
class Anexo:
    nome: str | None
    dados: bytes


def _data(valor: str | None) -> str | None:
    if not valor:
        return None
    try:
        return datetime.fromisoformat(valor.strip().replace("Z", "+00:00")).isoformat()
    except ValueError:
        return None


def _imagem_pequena(dados: bytes) -> bool:
    return len(dados) < MINIMO_IMAGEM and detectar_tipo(dados) in (JPEG, PNG)


def receber(
    repo: Repositorio,
    *,
    canal: str,
    id_externo: str,
    remetente: str | None,
    assunto: str | None,
    recebido_em: str | None,
    anexos: list[Anexo],
    texto: str | None = None,
) -> dict:
    canal = (canal or "").strip().lower()
    id_externo = (id_externo or "").strip()
    if canal not in CANAIS:
        raise RecebimentoInvalido("Canal inválido (use email ou whatsapp).")
    if not id_externo or len(id_externo) > 500:
        raise RecebimentoInvalido("Informe o identificador da mensagem (até 500 caracteres).")
    if len(anexos) > MAXIMO_ANEXOS:
        raise RecebimentoInvalido(f"No máximo {MAXIMO_ANEXOS} anexos por mensagem.")

    # E-mail enviado pelo formulário de envio (D-68): nome, telefone e região do candidato.
    formulario = ler_formulario(texto) if canal == "email" else None
    mensagem_id, ja_recebida = repo.registrar_mensagem(
        canal, id_externo, remetente, assunto, _data(recebido_em), len(anexos), formulario
    )
    if ja_recebida:
        log.info("Mensagem %s já recebida antes: nada a fazer", mensagem_id)
        return {"mensagem_id": mensagem_id, "ja_recebida": True, "itens": []}

    itens = []
    recebidos = len(anexos)
    anexos = [a for a in anexos if not _imagem_pequena(a.dados)]
    if recebidos != len(anexos):
        log.info("Mensagem %s: %s imagem(ns) pequena(s) ignorada(s)", mensagem_id, recebidos - len(anexos))
    if not anexos:
        motivo = MOTIVO_SO_IMAGENS_PEQUENAS if recebidos else MOTIVO_SEM_ANEXO
        resume_id, situacao = repo.registrar_anexo(
            mensagem_id, 0, None, None, None, None, None, "sem_documento", motivo
        )
        itens.append({"arquivo": None, "situacao": situacao, "motivo": motivo, "curriculo_id": resume_id})

    for indice, anexo in enumerate(anexos):
        nome = (anexo.nome or "").replace("\\", "/").rsplit("/", 1)[-1][:255] or None
        tamanho = len(anexo.dados)
        tipo = detectar_tipo(anexo.dados) if tamanho else None
        motivo = (
            MOTIVO_VAZIO if not tamanho
            else MOTIVO_TAMANHO if tamanho > LIMITE_ARQUIVO
            else MOTIVO_FORMATO if not tipo
            else None
        )
        if motivo:
            resume_id, situacao = repo.registrar_anexo(
                mensagem_id, indice, nome, None, tamanho or None, None, None, "rejeitado", motivo
            )
            itens.append({"arquivo": nome, "situacao": situacao, "motivo": motivo, "curriculo_id": resume_id})
            continue

        chave = f"entrada/{uuid.uuid4()}{EXTENSOES[tipo]}"
        repo.enviar_arquivo(chave, anexo.dados, tipo)  # armazenamento confirmado antes do registro
        resume_id, situacao = repo.registrar_anexo(
            mensagem_id, indice, nome, tipo, tamanho, hashlib.sha256(anexo.dados).hexdigest(), chave, "armazenado", None
        )
        if situacao in ("duplicado", "ja_registrado"):
            repo.apagar_arquivo(chave)
        itens.append({"arquivo": nome, "situacao": situacao, "curriculo_id": resume_id})

    log.info("Mensagem %s recebida (%s): %s", mensagem_id, canal, [i["situacao"] for i in itens])
    return {"mensagem_id": mensagem_id, "ja_recebida": False, "itens": itens}
