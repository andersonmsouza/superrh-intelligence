"""Configuração por variáveis de ambiente.

Lê `backend/.env` e, em desenvolvimento, também o `.env.local` da raiz (URL e
chave secreta do Supabase já ficam lá). Nada aqui é impresso em log.
"""

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

RAIZ_BACKEND = Path(__file__).resolve().parent.parent


@dataclass(frozen=True)
class Config:
    supabase_url: str
    supabase_chave: str
    ia_provedor: str
    gemini_api_key: str
    gemini_modelo: str
    anthropic_api_key: str | None
    claude_modelo: str
    intervalo_fila: float
    recebimento_token: str = ""


def carregar() -> Config:
    load_dotenv(RAIZ_BACKEND / ".env", override=False)
    load_dotenv(RAIZ_BACKEND.parent / ".env.local", override=False)
    return Config(
        supabase_url=os.getenv("SUPABASE_URL") or os.getenv("NEXT_PUBLIC_SUPABASE_URL", ""),
        supabase_chave=os.getenv("SUPABASE_SECRET_KEY", ""),
        ia_provedor=os.getenv("IA_PROVEDOR", "gemini").strip().lower(),
        gemini_api_key=os.getenv("GEMINI_API_KEY", ""),
        gemini_modelo=os.getenv("GEMINI_MODELO", "gemini-2.5-flash"),
        anthropic_api_key=os.getenv("ANTHROPIC_API_KEY") or None,
        claude_modelo=os.getenv("CLAUDE_MODELO", "claude-opus-5-5"),
        intervalo_fila=float(os.getenv("INTERVALO_FILA_SEGUNDOS", "3")),
        recebimento_token=os.getenv("RECEBIMENTO_TOKEN", "").strip(),
    )
