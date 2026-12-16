"""Repositório em memória com o mesmo contrato do RepositorioSupabase."""

import itertools

_ids = itertools.count(1)


def novo_id(prefixo: str) -> str:
    return f"{prefixo}-{next(_ids)}"


class RepositorioMemoria:
    def __init__(self):
        self.jobs: list[dict] = []
        self.curriculos: dict[str, dict] = {}
        self.arquivos: dict[str, bytes] = {}
        self.analises: list[dict] = []
        self.etapas: list[dict] = []
        self.candidaturas: dict[str, dict] = {}
        self.perfis: dict[str, dict] = {}

    # Preparação -------------------------------------------------------------
    def novo_job(self, **campos) -> dict:
        job = {"id": novo_id("job"), "status": "pendente", "attempts": 0, **campos}
        self.jobs.append(job)
        return job

    # Contrato -----------------------------------------------------------------
    def reivindicar(self):
        for job in self.jobs:
            if job["status"] == "pendente" and not job.get("adiado"):
                job["status"] = "processando"
                job["attempts"] += 1
                return dict(job)
        return None

    def _job(self, job):
        return next(j for j in self.jobs if j["id"] == job["id"])

    def concluir_job(self, job, analysis_id):
        self._job(job).update(status="concluido", analysis_id=analysis_id)

    def reagendar_job(self, job, segundos, mensagem):
        self._job(job).update(status="pendente", error_message=mensagem, espera=segundos)

    def adiar_job(self, job, segundos):
        self._job(job).update(status="pendente", attempts=max(job["attempts"] - 1, 0), adiado=segundos)

    def falhar_job(self, job, mensagem, analysis_id=None):
        self._job(job).update(status="erro", error_message=mensagem, analysis_id=analysis_id)

    def enfileirar_extracao(self, resume_id):
        if not any(j.get("resume_id") == resume_id and j["status"] in ("pendente", "processando") for j in self.jobs):
            self.novo_job(analysis_type="extracao", resume_id=resume_id)

    def carregar_curriculo(self, resume_id):
        return self.curriculos.get(resume_id)

    def baixar_arquivo(self, storage_key):
        return self.arquivos[storage_key]

    def marcar_curriculo(self, resume_id, status):
        self.curriculos[resume_id]["processing_status"] = status

    def registrar_etapa(self, resume_id, tentativa, status, etapa, erro=None, concluida=False):
        self.etapas.append({"resume_id": resume_id, "tentativa": tentativa, "status": status, "etapa": etapa, "erro": erro})

    def gravar_analise(self, analise):
        analise = {"id": novo_id("analise"), **analise}
        self.analises.append(analise)
        return analise["id"]

    def carregar_candidatura(self, application_id):
        return self.candidaturas.get(application_id)

    def perfil_aprovado(self, candidate_id):
        return self.perfis.get(candidate_id)

    def curriculo_vigente(self, candidate_id):
        return next((c for c in self.curriculos.values() if c["candidate_id"] == candidate_id and c["is_current"]), None)

    def extracao_mais_recente(self, resume_id):
        sucesso = [a for a in self.analises if a.get("resume_id") == resume_id and a["status"] == "sucesso"]
        return sucesso[-1] if sucesso else None

    def ultimo_job_extracao(self, resume_id):
        jobs = [j for j in self.jobs if j.get("resume_id") == resume_id]
        return jobs[-1] if jobs else None

    # Recebimento automático (Fase 8) ---------------------------------------------
    def registrar_mensagem(self, canal, id_externo, remetente, assunto, recebido_em, anexos, formulario=None):
        self.__dict__.setdefault("mensagens", {})
        chave = (canal, id_externo)
        if chave in self.mensagens:
            return self.mensagens[chave]["id"], True
        self.mensagens[chave] = {"id": novo_id("msg"), "remetente": remetente, "assunto": assunto, "formulario": formulario}
        return self.mensagens[chave]["id"], False

    def registrar_anexo(self, mensagem_id, indice, nome, mime, tamanho, sha256, chave, status, motivo):
        self.__dict__.setdefault("anexos", [])
        if status == "armazenado" and any(a["sha256"] == sha256 for a in self.anexos):
            situacao = "duplicado"
        else:
            situacao = "registrado" if status == "armazenado" else status
        resume_id = novo_id("curriculo")
        self.anexos.append({"id": resume_id, "mensagem": mensagem_id, "indice": indice, "nome": nome, "mime": mime,
                            "sha256": sha256 if situacao != "duplicado" else None, "chave": chave,
                            "situacao": situacao, "motivo": motivo})
        return resume_id, situacao

    def enviar_arquivo(self, chave, dados, mime):
        self.arquivos[chave] = dados

    def apagar_arquivo(self, chave):
        self.arquivos.pop(chave, None)
        self.__dict__.setdefault("apagados", []).append(chave)

    def mover_arquivo(self, origem, destino):
        self.arquivos[destino] = self.arquivos.pop(origem)

    def gravar_chave(self, resume_id, chave):
        self.curriculos[resume_id]["storage_key"] = chave

    def ligar_curriculo(self, resume_id, nome, email, telefone, regiao, cargo):
        self.__dict__.setdefault("ligacoes", []).append(
            {"resume_id": resume_id, "nome": nome, "email": email, "telefone": telefone, "regiao": regiao, "cargo": cargo})
        resposta = dict(self.__dict__.get("resposta_ligacao") or {"outcome": "novo", "candidate_id": "cand-novo"})
        atual = self.curriculos[resume_id]["storage_key"]
        resposta.setdefault("current_key", atual)
        resposta.setdefault("final_key", None if resposta["outcome"] in ("duplicado", "sem_identificacao")
                            else f"{resposta.get('candidate_id')}/{resume_id}.pdf")
        if resposta["outcome"] in ("novo", "existente"):
            self.curriculos[resume_id]["candidate_id"] = resposta["candidate_id"]
        if resposta["outcome"] == "duplicado":
            self.curriculos[resume_id]["processing_status"] = "rejeitado"
        return resposta
