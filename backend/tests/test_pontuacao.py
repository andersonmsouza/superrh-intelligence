from datetime import date

from superrh.pontuacao import (
    PESOS_V1,
    TETO_OBRIGATORIO,
    alinhar_requisitos,
    calcular,
    comparar_escolaridade,
    tempo_experiencia_meses,
)

HOJE = date(2026, 12, 13)


def avaliacao(**extra):
    base = {
        "experiencia_relacionada": {"nota": 80, "justificativa": "Dois anos como operadora de caixa."},
        "competencias": {"nota": 70, "justificativa": "Comunicação e trabalho em equipe."},
        "cursos_certificacoes": {"nota": 60, "justificativa": "Curso de atendimento."},
        "requisitos_obrigatorios": [],
        "requisitos_desejaveis": [],
        "pontos_fortes": ["Experiência em caixa"],
        "pontos_a_confirmar": [],
        "informacoes_ausentes": [],
        "justificativa": "Boa aderência.",
    }
    return base | extra


def req(texto, situacao):
    return {"requisito": texto, "situacao": situacao, "evidencia": "..."}


VAGA = {
    "requisitos_obrigatorios": ["Ensino médio completo", "Disponibilidade aos sábados"],
    "requisitos_desejaveis": ["Experiência com PDV"],
    "competencias": ["Atendimento"],
    "escolaridade_minima": "medio_completo",
}
PERFIL = {"escolaridade": {"nivel": "medio_completo", "descricao": None, "confianca": "encontrado"}}


def test_pesos_v1_somam_100():
    assert sum(PESOS_V1.values()) == 100


def test_calculo_com_todos_os_criterios():
    resultado = calcular(
        VAGA,
        PERFIL,
        avaliacao(
            requisitos_obrigatorios=[req("Ensino médio completo", "atendido"), req("Disponibilidade aos sábados", "atendido")],
            requisitos_desejaveis=[req("Experiência com PDV", "sem_informacao")],
        ),
    )
    # 30*80 + 25*100 + 15*50 + 15*70 + 10*100 + 5*60 = 8000 → 80,0
    assert resultado["score"] == 80.0
    assert not resultado["teto_aplicado"]
    assert "Confirmar: Experiência com PDV" in resultado["pontos_a_confirmar"]


def test_obrigatorio_nao_atendido_limita_a_40():
    resultado = calcular(
        VAGA,
        PERFIL,
        avaliacao(
            requisitos_obrigatorios=[req("Ensino médio completo", "atendido"), req("Disponibilidade aos sábados", "nao_atendido")],
            requisitos_desejaveis=[req("Experiência com PDV", "atendido")],
        ),
    )
    assert resultado["score_sem_teto"] > TETO_OBRIGATORIO
    assert resultado["score"] == TETO_OBRIGATORIO
    assert resultado["teto_aplicado"]
    assert resultado["requisitos_obrigatorios_nao_atendidos"] == ["Disponibilidade aos sábados"]


def test_sem_informacao_nao_aplica_teto_e_vira_ponto_a_confirmar():
    resultado = calcular(
        VAGA,
        PERFIL,
        avaliacao(requisitos_obrigatorios=[req("Ensino médio completo", "atendido"), req("Disponibilidade aos sábados", "sem_informacao")]),
    )
    assert not resultado["teto_aplicado"]
    assert "Confirmar: Disponibilidade aos sábados" in resultado["pontos_a_confirmar"]


def test_criterio_sem_conteudo_na_vaga_sai_da_conta():
    vaga = {"requisitos_obrigatorios": [], "requisitos_desejaveis": [], "competencias": [], "escolaridade_minima": None}
    resultado = calcular(vaga, {}, avaliacao())
    incluidos = [c["criterio"] for c in resultado["criterios"] if c["incluido"]]
    assert incluidos == ["experiencia_relacionada", "cursos_certificacoes"]
    # (30*80 + 5*60) / 35 = 77,1
    assert resultado["score"] == 77.1


def test_notas_do_modelo_fora_da_faixa_sao_limitadas():
    resultado = calcular(
        {"escolaridade_minima": None},
        {},
        avaliacao(experiencia_relacionada={"nota": 150, "justificativa": ""}, cursos_certificacoes={"nota": -5, "justificativa": ""}),
    )
    notas = {c["criterio"]: c["nota"] for c in resultado["criterios"]}
    assert notas["experiencia_relacionada"] == 100 and notas["cursos_certificacoes"] == 0


def test_escolaridade_comparada_pelo_codigo():
    assert comparar_escolaridade("medio_completo", "superior_incompleto")[0] == 100
    assert comparar_escolaridade("medio_completo", "medio_incompleto")[0] == 0
    nota, texto = comparar_escolaridade("medio_completo", None)
    assert nota == 50 and "Confirmar" in texto
    assert comparar_escolaridade(None, "medio_completo")[0] is None


def test_requisitos_alinhados_com_a_vaga():
    alinhados = alinhar_requisitos(
        ["Ensino médio completo", "Disponibilidade aos sábados", "CNH"],
        [req("ensino medio completo", "atendido"), req("Outra coisa", "nao_atendido")],
    )
    assert [a["situacao"] for a in alinhados] == ["atendido", "sem_informacao", "sem_informacao"]
    assert alinhados[2]["evidencia"] == "Não avaliado."


def test_tempo_de_experiencia_sem_contar_sobreposicao():
    experiencias = [
        {"inicio": "2021-03", "fim": None, "atual": True},  # 03/2021 a 12/2026 = 70 meses
        {"inicio": "2019-01", "fim": "2021-02", "atual": False},  # 26 meses, encostado no anterior
        {"inicio": "2022-01", "fim": "2022-06", "atual": False},  # dentro do atual: não soma
        {"inicio": "sem data", "fim": None, "atual": False},
    ]
    assert tempo_experiencia_meses(experiencias, HOJE) == 96
    assert tempo_experiencia_meses([{"inicio": None, "fim": None, "atual": False}], HOJE) is None
