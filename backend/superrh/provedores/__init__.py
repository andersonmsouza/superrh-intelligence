"""Fornecedores de IA. A escolha vem da configuração (IA_PROVEDOR)."""

from .base import Arquivo, ErroDefinitivo, ErroIA, ErroTemporario, Parte, Provedor, Texto


def criar_provedor(config) -> Provedor:
    if config.ia_provedor == "gemini":
        from .gemini import ProvedorGemini

        return ProvedorGemini(chave=config.gemini_api_key, modelo=config.gemini_modelo)
    if config.ia_provedor == "claude":
        from .claude import ProvedorClaude

        return ProvedorClaude(modelo=config.claude_modelo, chave=config.anthropic_api_key)
    raise ErroDefinitivo(f"Fornecedor de IA desconhecido: {config.ia_provedor!r} (use gemini ou claude).")


__all__ = ["Arquivo", "ErroDefinitivo", "ErroIA", "ErroTemporario", "Parte", "Provedor", "Texto", "criar_provedor"]
