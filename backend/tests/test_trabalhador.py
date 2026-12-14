from datetime import date

from superrh.leitura import PDF, PNG
from superrh.provedores import Arquivo, ErroDefinitivo, ErroTemporario, Texto
from superrh.provedores.falso import ProvedorFalso
from superrh.trabalhador import Trabalhador

from . import documentos
from .memoria import RepositorioMemoria

HOJE = date(2026, 12, 13)


def campo(valor, confianca="encontrado"):
    return {"valor": valor, "confianca": confianca}


EXTRACAO = {
    "nome": campo("Maria Fictícia da Silva (Fictício)"),
    "email": campo("maria.ficticia@example.com"),
    "telefone": campo("(61) 90000-0000"),
    "regiao_declarada": campo("Samambaia - DF"),
    "cargo_pretendido": campo("Operadora de caixa"),
    "disponibilidade": campo("Fins de semana e feriados"),
    "escolaridade": {"nivel": "medio_completo", "descricao": "Ensino médio completo", "confianca": "encontrado"},
    "formacoes": [],
    "cursos": [{"nome": "Atendimento ao cliente", "instituicao": None, "carga_horaria_horas": 20, "ano": 2020, "confianca": "encontrado"}],
    "certificacoes": [],
    "experiencias": [
        {"empresa": "Mercado Exemplo", "cargo": "Operadora de caixa", "inicio": "2021-03", "fim": None, "atual": True,
         "atividades": ["Atendimento ao cliente"], "confianca": "encontrado"}
    ],
    "competencias": [campo("Comunicação"), campo("Trabalho em equipe", "inferido")],
    "informacoes_ausentes": ["Pretensão salarial"],
    "resumo": "Operadora de caixa com experiência em supermercado.",
}

COMPATIBILIDADE = {
    "experiencia_relacionada": {"nota": 90, "justificativa": "Operadora de caixa desde 2021."},
    "competencias": {"nota": 80, "justificativa": "Comunicação."},
    "cursos_certificacoes": {"nota": 60, "justificativa": "Curso de atendimento."},
    "requisitos_obrigatorios": [{"requisito": "Ensino médio completo", "situacao": "atendido", "evidencia": "Médio completo."}],
    "requisitos_desejaveis": [],
    "pontos_fortes": ["Experiência em caixa"],
    "pontos_a_confirmar": [],
    "informacoes_ausentes": [],
    "justificativa": "Perfil aderente.",
}


def preparar(arquivo=None, mime=PDF):
    repo = RepositorioMemoria()
    repo.curriculos["cv1"] = {"id": "cv1", "candidate_id": "cand1", "mime_type": mime, "storage_key": "cand1/cv1",
                              "is_current": True, "processing_status": "armazenado"}
    repo.arquivos["cand1/cv1"] = arquivo or documentos.pdf_com_texto()
    repo.candidaturas["app1"] = {
        "id": "app1", "candidate_id": "cand1", "unit_id": "u01",
        "jobs": {"title": "Operador(a) de caixa (Fictício)", "description": "Atendimento no caixa.",
                 "required_requirements": ["Ensino médio completo"], "desired_requirements": [],
                 "competencies": ["Comunicação"], "education_level": "medio_completo", "experience": None,
                 "status": "aberta", "job_positions": {"name": "Operador(a) de caixa"}},
    }
    return repo


def test_extracao_grava_analise_com_modelo_versao_e_tempo_calculado():
    repo = preparar()
    provedor = ProvedorFalso([EXTRACAO])
    job = repo.novo_job(analysis_type="extracao", resume_id="cv1")

    assert Trabalhador(repo, provedor, hoje=lambda: HOJE).processar_um()

    analise = repo.analises[-1]
    assert analise["status"] == "sucesso" and analise["model"] == "falso/teste"
    assert analise["prompt_version"] == "extracao-v1"
    assert analise["result"]["dados"]["nome"]["valor"] == "Maria Fictícia da Silva (Fictício)"
    assert analise["result"]["calculado"]["tempo_experiencia_meses"] == 70
    assert analise["result"]["leitura"]["metodo"] == "texto_pdf"
    assert repo.curriculos["cv1"]["processing_status"] == "analisado"
    assert repo.jobs[0]["status"] == "concluido" and repo.jobs[0]["analysis_id"] == analise["id"]
    assert job["id"] == repo.jobs[0]["id"]
    # PDF com texto: só o texto vai para o modelo.
    assert all(isinstance(p, Texto) for p in provedor.pedidos[0]["partes"])


def test_imagem_vai_como_arquivo_para_o_modelo():
    repo = preparar(documentos.imagem("PNG"), PNG)
    provedor = ProvedorFalso([EXTRACAO])
    repo.novo_job(analysis_type="extracao", resume_id="cv1")
    Trabalhador(repo, provedor, hoje=lambda: HOJE).processar_um()
    assert isinstance(provedor.pedidos[0]["partes"][0], Arquivo)
    assert repo.analises[-1]["result"]["leitura"]["metodo"] == "imagem"


def test_erro_temporario_volta_para_a_fila_e_depois_vira_erro():
    repo = preparar()
    provedor = ProvedorFalso([ErroTemporario("Limite de uso.")] * 3)
    repo.novo_job(analysis_type="extracao", resume_id="cv1")
    trabalhador = Trabalhador(repo, provedor, hoje=lambda: HOJE)

    trabalhador.processar_um()
    assert repo.jobs[0]["status"] == "pendente" and repo.jobs[0]["espera"] == 60
    trabalhador.processar_um()
    trabalhador.processar_um()
    assert repo.jobs[0]["status"] == "erro"
    assert "após 3 tentativas" in repo.jobs[0]["error_message"]
    assert repo.curriculos["cv1"]["processing_status"] == "erro"
    assert repo.analises[-1]["status"] == "erro"


def test_resposta_fora_do_formato_e_tentada_de_novo():
    repo = preparar()
    provedor = ProvedorFalso([{"nome": "incompleto"}, EXTRACAO])
    repo.novo_job(analysis_type="extracao", resume_id="cv1")
    trabalhador = Trabalhador(repo, provedor, hoje=lambda: HOJE)
    trabalhador.processar_um()
    assert repo.jobs[0]["status"] == "pendente"
    trabalhador.processar_um()
    assert repo.jobs[0]["status"] == "concluido"


def test_arquivo_invalido_e_erro_definitivo_sem_chamar_a_ia():
    repo = preparar(b"isto nao e um pdf")
    provedor = ProvedorFalso([])
    repo.novo_job(analysis_type="extracao", resume_id="cv1")
    Trabalhador(repo, provedor, hoje=lambda: HOJE).processar_um()
    assert repo.jobs[0]["status"] == "erro"
    assert "não corresponde" in repo.jobs[0]["error_message"]
    assert provedor.pedidos == []


def test_erro_definitivo_do_fornecedor_nao_e_repetido():
    repo = preparar()
    repo.novo_job(analysis_type="extracao", resume_id="cv1")
    Trabalhador(repo, ProvedorFalso([ErroDefinitivo("Chave recusada.")]), hoje=lambda: HOJE).processar_um()
    assert repo.jobs[0]["status"] == "erro" and repo.jobs[0]["error_message"] == "Chave recusada."


def test_comparacao_espera_a_leitura_do_curriculo():
    repo = preparar()
    provedor = ProvedorFalso([EXTRACAO, COMPATIBILIDADE])
    repo.novo_job(analysis_type="compatibilidade", application_id="app1")
    trabalhador = Trabalhador(repo, provedor, hoje=lambda: HOJE)

    trabalhador.processar_um()  # sem extração: pede a leitura e adia
    comparacao, extracao = repo.jobs
    assert comparacao["status"] == "pendente" and comparacao["attempts"] == 0 and comparacao["adiado"] == 30
    assert extracao["analysis_type"] == "extracao" and extracao["resume_id"] == "cv1"

    comparacao["adiado"] = None
    repo.jobs.reverse()  # a leitura vem primeiro
    trabalhador.processar_um()
    trabalhador.processar_um()
    analise = repo.analises[-1]
    assert analise["analysis_type"] == "compatibilidade" and analise["status"] == "sucesso"
    assert analise["result"]["fonte"] == "extracao"
    assert analise["criteria_version"] == "v1" and analise["weights"]["experiencia_relacionada"] == 30
    # 30*90 + 25*100 + 15*80 + 10*100 + 5*60 = 7700 / 85 = 90,6
    assert analise["score"] == 90.6


def test_comparacao_usa_o_perfil_aprovado_quando_existe():
    repo = preparar()
    repo.perfis["cand1"] = {"data": EXTRACAO | {"escolaridade": {"nivel": "fundamental_completo", "descricao": None,
                                                                 "confianca": "encontrado"}},
                            "source_analysis_id": "analise-x"}
    provedor = ProvedorFalso([COMPATIBILIDADE])
    repo.novo_job(analysis_type="compatibilidade", application_id="app1")
    Trabalhador(repo, provedor, hoje=lambda: HOJE).processar_um()
    analise = repo.analises[-1]
    assert analise["result"]["fonte"] == "perfil_aprovado"
    assert analise["result"]["analise_extracao_id"] == "analise-x"
    escolaridade = next(c for c in analise["result"]["criterios"] if c["criterio"] == "escolaridade")
    assert escolaridade["nota"] == 0  # fundamental completo < médio completo


def test_comparacao_sem_curriculo_e_erro_claro():
    repo = preparar()
    repo.curriculos.clear()
    repo.novo_job(analysis_type="compatibilidade", application_id="app1")
    Trabalhador(repo, ProvedorFalso([]), hoje=lambda: HOJE).processar_um()
    assert repo.jobs[0]["status"] == "erro"
    assert "não tem currículo" in repo.jobs[0]["error_message"]


def test_comparacao_nao_espera_para_sempre_uma_leitura_que_falhou():
    repo = preparar()
    repo.novo_job(analysis_type="extracao", resume_id="cv1", status="erro")
    repo.novo_job(analysis_type="compatibilidade", application_id="app1")
    Trabalhador(repo, ProvedorFalso([]), hoje=lambda: HOJE).processar_um()
    assert repo.jobs[1]["status"] == "erro"
    assert "Reprocesse o currículo" in repo.jobs[1]["error_message"]


def test_prompts_proibem_atributos_protegidos():
    repo = preparar()
    provedor = ProvedorFalso([EXTRACAO])
    repo.novo_job(analysis_type="extracao", resume_id="cv1")
    Trabalhador(repo, provedor, hoje=lambda: HOJE).processar_um()
    sistema = provedor.pedidos[0]["sistema"]
    assert "Não registre nem use idade" in sistema and "religião" in sistema


def test_fila_vazia():
    assert Trabalhador(RepositorioMemoria(), ProvedorFalso([])).processar_um() is False
