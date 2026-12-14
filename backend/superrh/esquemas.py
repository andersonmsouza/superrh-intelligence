"""Formatos que a IA deve devolver (saída estruturada) e que o código valida.

Os nomes ficam em português porque aparecem no resultado gravado e na interface.
Nenhum campo pede atributos protegidos (idade, gênero, estado civil, raça,
religião, deficiência, saúde, documentos): minimização (§6.4, LGPD).
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict

Confianca = Literal["encontrado", "inferido", "nao_identificado"]

NivelEscolaridade = Literal[
    "fundamental_incompleto",
    "fundamental_completo",
    "medio_incompleto",
    "medio_completo",
    "tecnico",
    "superior_incompleto",
    "superior_completo",
]

SituacaoRequisito = Literal["atendido", "nao_atendido", "sem_informacao"]


class Base(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ---------------------------------------------------------------------------
# Extração do currículo
# ---------------------------------------------------------------------------
class CampoTexto(Base):
    valor: str | None
    confianca: Confianca


class ItemTexto(Base):
    valor: str
    confianca: Confianca


class Escolaridade(Base):
    nivel: NivelEscolaridade | None
    descricao: str | None
    confianca: Confianca


class Formacao(Base):
    curso: str
    instituicao: str | None
    situacao: Literal["concluido", "cursando", "trancado", "nao_informado"]
    ano_conclusao: int | None
    confianca: Confianca


class Curso(Base):
    nome: str
    instituicao: str | None
    carga_horaria_horas: int | None
    ano: int | None
    confianca: Confianca


class Experiencia(Base):
    empresa: str | None
    cargo: str | None
    inicio: str | None  # AAAA-MM ou AAAA
    fim: str | None  # AAAA-MM ou AAAA; nulo se atual ou não informado
    atual: bool
    atividades: list[str]
    confianca: Confianca


class Extracao(Base):
    nome: CampoTexto
    email: CampoTexto
    telefone: CampoTexto
    regiao_declarada: CampoTexto
    cargo_pretendido: CampoTexto
    disponibilidade: CampoTexto
    escolaridade: Escolaridade
    formacoes: list[Formacao]
    cursos: list[Curso]
    certificacoes: list[ItemTexto]
    experiencias: list[Experiencia]
    competencias: list[ItemTexto]
    informacoes_ausentes: list[str]
    resumo: str | None


# ---------------------------------------------------------------------------
# Comparação candidato × vaga (o modelo avalia; o código calcula, D-09/D-49)
# ---------------------------------------------------------------------------
class AvaliacaoCriterio(Base):
    nota: int  # 0 a 100; o código limita a faixa
    justificativa: str


class AvaliacaoRequisito(Base):
    requisito: str
    situacao: SituacaoRequisito
    evidencia: str


class Compatibilidade(Base):
    experiencia_relacionada: AvaliacaoCriterio
    competencias: AvaliacaoCriterio
    cursos_certificacoes: AvaliacaoCriterio
    requisitos_obrigatorios: list[AvaliacaoRequisito]
    requisitos_desejaveis: list[AvaliacaoRequisito]
    pontos_fortes: list[str]
    pontos_a_confirmar: list[str]
    informacoes_ausentes: list[str]
    justificativa: str


def schema_json(modelo: type[BaseModel]) -> dict:
    """JSON Schema autocontido (sem $ref, títulos ou valores padrão), aceito pelos
    modos de saída estruturada do Gemini e do Claude."""
    bruto = modelo.model_json_schema()
    definicoes = bruto.pop("$defs", {})

    def limpar(no):
        if isinstance(no, dict):
            if "$ref" in no:
                return limpar(definicoes[no["$ref"].split("/")[-1]])
            return {k: limpar(v) for k, v in no.items() if k not in ("title", "default")}
        if isinstance(no, list):
            return [limpar(item) for item in no]
        return no

    return limpar(bruto)
