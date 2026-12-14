"""Score v1 (D-09, D-49): o modelo avalia cada critério; este código calcula.

Funções puras, testadas sem IA e sem banco.
"""

import re
import unicodedata
from datetime import date

VERSAO_CRITERIOS = "v1"

PESOS_V1 = {
    "experiencia_relacionada": 30,
    "requisitos_obrigatorios": 25,
    "requisitos_desejaveis": 15,
    "competencias": 15,
    "escolaridade": 10,
    "cursos_certificacoes": 5,
}
NOMES_CRITERIOS = {
    "experiencia_relacionada": "Experiência relacionada à função",
    "requisitos_obrigatorios": "Requisitos obrigatórios",
    "requisitos_desejaveis": "Requisitos desejáveis",
    "competencias": "Competências",
    "escolaridade": "Escolaridade",
    "cursos_certificacoes": "Cursos e certificações",
}
TETO_OBRIGATORIO = 40
VALOR_SITUACAO = {"atendido": 1.0, "sem_informacao": 0.5, "nao_atendido": 0.0}

ORDEM_ESCOLARIDADE = [
    "fundamental_incompleto",
    "fundamental_completo",
    "medio_incompleto",
    "medio_completo",
    "tecnico",
    "superior_incompleto",
    "superior_completo",
]
NOMES_ESCOLARIDADE = {
    "fundamental_incompleto": "fundamental incompleto",
    "fundamental_completo": "fundamental completo",
    "medio_incompleto": "médio incompleto",
    "medio_completo": "médio completo",
    "tecnico": "técnico",
    "superior_incompleto": "superior incompleto",
    "superior_completo": "superior completo",
}


# ---------------------------------------------------------------------------
# Tempo de experiência (calculado pelo código a partir das experiências)
# ---------------------------------------------------------------------------
def _mes(valor: str | None) -> int | None:
    """'2021-03' ou '2021' → índice de mês (ano*12 + mês-1)."""
    if not valor:
        return None
    achado = re.fullmatch(r"\s*(\d{4})(?:-(\d{1,2}))?\s*", valor)
    if not achado:
        return None
    ano, mes = int(achado.group(1)), int(achado.group(2) or 1)
    if not 1950 <= ano <= 2100 or not 1 <= mes <= 12:
        return None
    return ano * 12 + mes - 1


def tempo_experiencia_meses(experiencias: list[dict], hoje: date) -> int | None:
    """Soma dos períodos, sem contar duas vezes os que se sobrepõem. Nulo se nenhum período tiver datas."""
    agora = hoje.year * 12 + hoje.month - 1
    intervalos = []
    for exp in experiencias:
        inicio = _mes(exp.get("inicio"))
        fim = agora if exp.get("atual") else _mes(exp.get("fim"))
        if inicio is None or fim is None or fim < inicio:
            continue
        intervalos.append((inicio, min(fim, agora)))
    if not intervalos:
        return None
    total, atual_inicio, atual_fim = 0, None, None
    for inicio, fim in sorted(intervalos):
        if atual_fim is None or inicio > atual_fim + 1:
            if atual_fim is not None:
                total += atual_fim - atual_inicio + 1
            atual_inicio, atual_fim = inicio, fim
        else:
            atual_fim = max(atual_fim, fim)
    total += atual_fim - atual_inicio + 1
    return total


# ---------------------------------------------------------------------------
# Escolaridade (comparada pelo código)
# ---------------------------------------------------------------------------
def comparar_escolaridade(minimo: str | None, candidato: str | None) -> tuple[int | None, str]:
    """(nota, explicação). Nota nula: critério fora da conta (a vaga não exige escolaridade)."""
    if not minimo:
        return None, "A vaga não exige escolaridade mínima."
    nome_minimo = NOMES_ESCOLARIDADE.get(minimo, minimo)
    if candidato not in ORDEM_ESCOLARIDADE:
        return 50, f"Escolaridade não identificada no currículo; a vaga pede {nome_minimo}. Confirmar na entrevista."
    nome_candidato = NOMES_ESCOLARIDADE[candidato]
    if ORDEM_ESCOLARIDADE.index(candidato) >= ORDEM_ESCOLARIDADE.index(minimo):
        return 100, f"Tem {nome_candidato}; a vaga pede {nome_minimo}."
    return 0, f"Tem {nome_candidato}; a vaga pede {nome_minimo}."


# ---------------------------------------------------------------------------
# Requisitos
# ---------------------------------------------------------------------------
def _normalizar(texto: str) -> str:
    sem_acento = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return " ".join(sem_acento.lower().split())


def alinhar_requisitos(da_vaga: list[str], avaliados: list[dict]) -> list[dict]:
    """Um item por requisito da vaga, na ordem da vaga. Procura pelo texto; senão, pela posição;
    requisito não avaliado pelo modelo fica "sem_informacao"."""
    por_texto = {_normalizar(a.get("requisito", "")): a for a in avaliados}
    alinhados = []
    for indice, requisito in enumerate(da_vaga):
        avaliacao = por_texto.get(_normalizar(requisito))
        if avaliacao is None and indice < len(avaliados) and len(avaliados) == len(da_vaga):
            avaliacao = avaliados[indice]
        situacao = avaliacao.get("situacao") if avaliacao else None
        if situacao not in VALOR_SITUACAO:
            situacao = "sem_informacao"
        alinhados.append(
            {
                "requisito": requisito,
                "situacao": situacao,
                "evidencia": (avaliacao or {}).get("evidencia") or "Não avaliado.",
            }
        )
    return alinhados


def _nota_requisitos(itens: list[dict]) -> int | None:
    if not itens:
        return None
    return round(100 * sum(VALOR_SITUACAO[i["situacao"]] for i in itens) / len(itens))


def _limitar(nota) -> int:
    try:
        return max(0, min(100, int(nota)))
    except (TypeError, ValueError):
        return 0


# ---------------------------------------------------------------------------
# Cálculo
# ---------------------------------------------------------------------------
def calcular(vaga: dict, perfil: dict, avaliacao: dict) -> dict:
    """vaga: competencias, requisitos_obrigatorios, requisitos_desejaveis, escolaridade_minima.
    perfil: dados no formato da extração. avaliacao: saída do modelo (Compatibilidade)."""
    obrigatorios = alinhar_requisitos(vaga.get("requisitos_obrigatorios") or [], avaliacao.get("requisitos_obrigatorios") or [])
    desejaveis = alinhar_requisitos(vaga.get("requisitos_desejaveis") or [], avaliacao.get("requisitos_desejaveis") or [])
    nivel = ((perfil.get("escolaridade") or {}).get("nivel")) if isinstance(perfil.get("escolaridade"), dict) else None
    nota_escolaridade, texto_escolaridade = comparar_escolaridade(vaga.get("escolaridade_minima"), nivel)

    def do_modelo(chave):
        item = avaliacao.get(chave) or {}
        return _limitar(item.get("nota")), item.get("justificativa") or ""

    notas = {
        "experiencia_relacionada": (*do_modelo("experiencia_relacionada"), "modelo"),
        "requisitos_obrigatorios": (
            _nota_requisitos(obrigatorios),
            f"{sum(i['situacao'] == 'atendido' for i in obrigatorios)} de {len(obrigatorios)} atendidos."
            if obrigatorios else "A vaga não tem requisitos obrigatórios.",
            "codigo",
        ),
        "requisitos_desejaveis": (
            _nota_requisitos(desejaveis),
            f"{sum(i['situacao'] == 'atendido' for i in desejaveis)} de {len(desejaveis)} atendidos."
            if desejaveis else "A vaga não tem requisitos desejáveis.",
            "codigo",
        ),
        "competencias": (
            (*do_modelo("competencias"), "modelo")
            if vaga.get("competencias")
            else (None, "A vaga não lista competências.", "codigo")
        ),
        "escolaridade": (nota_escolaridade, texto_escolaridade, "codigo"),
        "cursos_certificacoes": (*do_modelo("cursos_certificacoes"), "modelo"),
    }

    criterios, soma, soma_pesos = [], 0.0, 0
    for chave, peso in PESOS_V1.items():
        nota, justificativa, origem = notas[chave]
        incluido = nota is not None
        if incluido:
            soma += peso * nota
            soma_pesos += peso
        criterios.append(
            {
                "criterio": chave,
                "nome": NOMES_CRITERIOS[chave],
                "peso": peso,
                "nota": nota,
                "incluido": incluido,
                "origem": origem,
                "justificativa": justificativa,
            }
        )

    calculado = round(soma / soma_pesos, 1) if soma_pesos else 0.0
    nao_atendidos = [i["requisito"] for i in obrigatorios if i["situacao"] == "nao_atendido"]
    teto = bool(nao_atendidos) and calculado > TETO_OBRIGATORIO
    score = float(TETO_OBRIGATORIO) if teto else calculado

    a_confirmar = list(avaliacao.get("pontos_a_confirmar") or [])
    for item in obrigatorios + desejaveis:
        if item["situacao"] == "sem_informacao" and not any(item["requisito"].lower() in p.lower() for p in a_confirmar):
            a_confirmar.append(f"Confirmar: {item['requisito']}")
    if nota_escolaridade == 50:
        a_confirmar.append(texto_escolaridade)

    return {
        "score": score,
        "score_sem_teto": calculado,
        "teto_aplicado": teto,
        "requisitos_obrigatorios_nao_atendidos": nao_atendidos,
        "criterios": criterios,
        "requisitos_obrigatorios": obrigatorios,
        "requisitos_desejaveis": desejaveis,
        "pontos_fortes": list(avaliacao.get("pontos_fortes") or []),
        "pontos_a_confirmar": a_confirmar,
        "informacoes_ausentes": list(avaliacao.get("informacoes_ausentes") or []),
        "justificativa": avaliacao.get("justificativa") or "",
    }
