"""Trabalhador da fila de análises (D-50): retira um pedido, executa e grava o resultado.

Uso direto (sem o servidor web):
    uv run python -m superrh.trabalhador            # processa até a fila esvaziar
"""

import logging
from collections.abc import Callable
from datetime import date

from pydantic import ValidationError

from . import prompts
from .esquemas import Compatibilidade, Extracao, schema_json
from .leitura import ler
from .pontuacao import NOMES_ESCOLARIDADE, PESOS_V1, VERSAO_CRITERIOS, calcular, tempo_experiencia_meses
from .provedores import ErroDefinitivo, ErroTemporario, Provedor
from .repositorio import Repositorio

log = logging.getLogger("superrh.trabalhador")

MAX_TENTATIVAS = 3
ESPERA_LEITURA_SEGUNDOS = 30
SCHEMA_EXTRACAO = schema_json(Extracao)
SCHEMA_COMPATIBILIDADE = schema_json(Compatibilidade)


class Adiar(Exception):
    """O pedido depende de outro (ex.: a leitura do currículo) e volta para a fila sem contar tentativa."""

    def __init__(self, segundos: int):
        super().__init__(segundos)
        self.segundos = segundos


class Trabalhador:
    def __init__(self, repositorio: Repositorio, provedor: Provedor, hoje: Callable[[], date] = date.today):
        self.repo = repositorio
        self.provedor = provedor
        self.hoje = hoje

    def processar_um(self) -> bool:
        """Processa um pedido. Devolve False se a fila estava vazia."""
        job = self.repo.reivindicar()
        if not job:
            return False
        try:
            if job["analysis_type"] == "extracao":
                self._extracao(job)
            else:
                self._compatibilidade(job)
        except Adiar as adiar:
            self.repo.adiar_job(job, adiar.segundos)
        except ErroTemporario as erro:
            if job["attempts"] < MAX_TENTATIVAS:
                self.repo.reagendar_job(job, 60 * job["attempts"], str(erro))
            else:
                self._falhar(job, f"{erro} (após {job['attempts']} tentativas)")
        except ErroDefinitivo as erro:
            self._falhar(job, str(erro))
        except Exception:
            log.exception("Erro inesperado no pedido %s", job["id"])
            self._falhar(job, "Erro interno no processamento. Tente reprocessar.")
        return True

    def processar_tudo(self, limite: int = 100) -> int:
        feitos = 0
        while feitos < limite and self.processar_um():
            feitos += 1
        return feitos

    # ------------------------------------------------------------------
    def _falhar(self, job: dict, mensagem: str) -> None:
        analise = {
            "analysis_type": job["analysis_type"],
            "status": "erro",
            "model": self.provedor.nome,
            "error_message": mensagem[:4000],
        }
        if job["analysis_type"] == "extracao":
            analise |= {"resume_id": job["resume_id"], "prompt_version": prompts.VERSAO_EXTRACAO}
            self.repo.marcar_curriculo(job["resume_id"], "erro")
            self.repo.registrar_etapa(job["resume_id"], max(job["attempts"], 1), "erro", "falha", mensagem, True)
        else:
            analise |= {"application_id": job["application_id"], "prompt_version": prompts.VERSAO_COMPATIBILIDADE}
        analysis_id = self.repo.gravar_analise(analise)
        self.repo.falhar_job(job, mensagem, analysis_id)

    def _validar(self, modelo, bruto: dict):
        try:
            return modelo.model_validate(bruto)
        except ValidationError as erro:
            raise ErroTemporario("A resposta da IA veio fora do formato esperado.") from erro

    # Extração -----------------------------------------------------------
    def _extracao(self, job: dict) -> None:
        resume_id, tentativa = job["resume_id"], job["attempts"]
        curriculo = self.repo.carregar_curriculo(resume_id)
        if not curriculo or not curriculo.get("storage_key"):
            raise ErroDefinitivo("O arquivo do currículo não foi encontrado.")

        self.repo.marcar_curriculo(resume_id, "processando")
        self.repo.registrar_etapa(resume_id, tentativa, "processando", "leitura")
        documento = ler(self.repo.baixar_arquivo(curriculo["storage_key"]), curriculo["mime_type"])
        self.repo.registrar_etapa(resume_id, tentativa, "processado", "leitura", concluida=True)

        self.repo.registrar_etapa(resume_id, tentativa, "processando", "extracao_ia")
        bruto = self.provedor.gerar_json(
            sistema=prompts.SISTEMA_EXTRACAO, partes=prompts.partes_extracao(documento), schema=SCHEMA_EXTRACAO
        )
        dados = self._validar(Extracao, bruto).model_dump()

        analysis_id = self.repo.gravar_analise(
            {
                "analysis_type": "extracao",
                "resume_id": resume_id,
                "status": "sucesso",
                "model": self.provedor.nome,
                "prompt_version": prompts.VERSAO_EXTRACAO,
                "result": {
                    "dados": dados,
                    "calculado": {"tempo_experiencia_meses": tempo_experiencia_meses(dados["experiencias"], self.hoje())},
                    "leitura": {"metodo": documento.metodo},
                },
            }
        )
        self.repo.registrar_etapa(resume_id, tentativa, "analisado", "extracao_ia", concluida=True)
        # Recebido por e-mail/WhatsApp: agora que a IA leu, liga ao candidato (D-53).
        if not curriculo.get("candidate_id") and curriculo.get("inbound_message_id"):
            if self._ligar(curriculo, dados, tentativa) == "duplicado":
                self.repo.concluir_job(job, analysis_id)
                return
        self.repo.marcar_curriculo(resume_id, "analisado")
        self.repo.concluir_job(job, analysis_id)

    def _ligar(self, curriculo: dict, dados: dict, tentativa: int) -> str:
        resume_id = curriculo["id"]
        self.repo.registrar_etapa(resume_id, tentativa, "processando", "identificacao")
        valor = lambda campo: (dados.get(campo) or {}).get("valor")  # noqa: E731
        ligacao = self.repo.ligar_curriculo(
            resume_id, valor("nome"), valor("email"), valor("telefone"), valor("regiao_declarada"), valor("cargo_pretendido")
        )
        situacao = ligacao["outcome"]
        if situacao == "sem_identificacao":
            raise ErroDefinitivo(
                "Não foi possível identificar o candidato: o currículo não tem nome, e-mail nem telefone legíveis. "
                "Confira o arquivo na tela Recebimentos."
            )
        if situacao == "duplicado":
            self.repo.apagar_arquivo(ligacao["current_key"])
            log.info("Currículo %s descartado: o candidato já tinha o mesmo arquivo", resume_id)
            return situacao
        if ligacao.get("final_key") and ligacao["final_key"] != ligacao["current_key"]:
            self.repo.mover_arquivo(ligacao["current_key"], ligacao["final_key"])
            self.repo.gravar_chave(resume_id, ligacao["final_key"])
        self.repo.registrar_etapa(resume_id, tentativa, "analisado", "identificacao", concluida=True)
        log.info("Currículo %s ligado ao candidato %s (%s)", resume_id, ligacao["candidate_id"], situacao)
        return situacao

    # Comparação ----------------------------------------------------------
    def _perfil(self, candidate_id: str) -> tuple[dict, str, str | None]:
        """(dados, fonte, id da extração). Perfil aprovado tem prioridade (D-48)."""
        aprovado = self.repo.perfil_aprovado(candidate_id)
        if aprovado:
            return aprovado["data"], "perfil_aprovado", aprovado.get("source_analysis_id")

        curriculo = self.repo.curriculo_vigente(candidate_id)
        if not curriculo:
            raise ErroDefinitivo("O candidato não tem currículo para comparar com a vaga.")
        ultimo_job = self.repo.ultimo_job_extracao(curriculo["id"])
        if ultimo_job and ultimo_job["status"] in ("pendente", "processando"):
            raise Adiar(ESPERA_LEITURA_SEGUNDOS)
        extracao = self.repo.extracao_mais_recente(curriculo["id"])
        if extracao:
            return extracao["result"]["dados"], "extracao", extracao["id"]
        if ultimo_job and ultimo_job["status"] == "erro":
            raise ErroDefinitivo("A leitura do currículo falhou. Reprocesse o currículo antes de comparar.")
        self.repo.enfileirar_extracao(curriculo["id"])
        raise Adiar(ESPERA_LEITURA_SEGUNDOS)

    def _compatibilidade(self, job: dict) -> None:
        candidatura = self.repo.carregar_candidatura(job["application_id"])
        if not candidatura or not candidatura.get("jobs"):
            raise ErroDefinitivo("A candidatura não foi encontrada.")
        vaga_bd = candidatura["jobs"]
        dados, fonte, extracao_id = self._perfil(candidatura["candidate_id"])

        vaga = {
            "requisitos_obrigatorios": vaga_bd.get("required_requirements") or [],
            "requisitos_desejaveis": vaga_bd.get("desired_requirements") or [],
            "competencias": vaga_bd.get("competencies") or [],
            "escolaridade_minima": vaga_bd.get("education_level"),
        }
        vaga_para_modelo = {
            "titulo": vaga_bd.get("title"),
            "cargo": (vaga_bd.get("job_positions") or {}).get("name"),
            "descricao": vaga_bd.get("description"),
            "requisitos_obrigatorios": vaga["requisitos_obrigatorios"],
            "requisitos_desejaveis": vaga["requisitos_desejaveis"],
            "competencias": vaga["competencias"],
            "escolaridade_minima": NOMES_ESCOLARIDADE.get(vaga["escolaridade_minima"] or "", "não exigida"),
            "experiencia_necessaria": vaga_bd.get("experience") or "não informada",
        }
        perfil_para_modelo = {
            **dados,
            "tempo_total_de_experiencia_meses": tempo_experiencia_meses(dados.get("experiencias") or [], self.hoje()),
        }

        bruto = self.provedor.gerar_json(
            sistema=prompts.SISTEMA_COMPATIBILIDADE,
            partes=prompts.partes_compatibilidade(vaga_para_modelo, perfil_para_modelo),
            schema=SCHEMA_COMPATIBILIDADE,
        )
        avaliacao = self._validar(Compatibilidade, bruto).model_dump()
        resultado = calcular(vaga, dados, avaliacao)

        analysis_id = self.repo.gravar_analise(
            {
                "analysis_type": "compatibilidade",
                "application_id": job["application_id"],
                "status": "sucesso",
                "model": self.provedor.nome,
                "prompt_version": prompts.VERSAO_COMPATIBILIDADE,
                "criteria_version": VERSAO_CRITERIOS,
                "weights": PESOS_V1,
                "score": resultado["score"],
                "result": {**resultado, "fonte": fonte, "analise_extracao_id": extracao_id},
            }
        )
        self.repo.concluir_job(job, analysis_id)


def principal() -> None:
    from .config import carregar
    from .provedores import criar_provedor
    from .repositorio import RepositorioSupabase

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    config = carregar()
    trabalhador = Trabalhador(RepositorioSupabase(config.supabase_url, config.supabase_chave), criar_provedor(config))
    feitos = trabalhador.processar_tudo()
    log.info("Pedidos processados: %s", feitos)


if __name__ == "__main__":
    principal()
