"""Testa o login IMAP da conta de e-mail de TESTE (Fase 8, D-52) e mostra a resposta do servidor.

Serve para descobrir por que o n8n não conecta: o n8n só mostra "Command failed".
A senha é pedida sem aparecer na tela, não é gravada e nunca é impressa.

    cd backend
    uv run python -m ferramentas.testar_imap
"""

import getpass
import imaplib
import sys


def principal() -> int:
    host = "imap.gmail.com"
    usuario = input("E-mail da conta de TESTE: ").strip()
    digitada = getpass.getpass("Senha de app (não aparece ao digitar): ")
    senha = "".join(digitada.split())  # tira espaços, inclusive os invisíveis da tela do Google
    estranhos = sum(1 for c in senha if not c.isascii() or not c.isalpha())
    print(f"\nUsuário com {len(usuario)} caracteres.")
    print(f"Senha: {len(digitada)} caracteres colados, {len(digitada) - len(senha)} espaços removidos, "
          f"{len(senha)} restantes (a senha de app tem 16 letras); {estranhos} caracteres que não são letras.")
    digitada = ""

    try:
        conexao = imaplib.IMAP4_SSL(host, 993, timeout=30)
    except OSError as erro:
        print(f"Não conectou ao servidor {host}: {erro}")
        return 1
    try:
        conexao.login(usuario, senha)
    except imaplib.IMAP4.error as erro:
        print("O Gmail RECUSOU o login. Resposta do servidor:")
        print(f"  {erro}")
        return 1
    finally:
        senha = ""

    estado, pastas = conexao.list()
    print(f"Login OK. Pastas encontradas: {len(pastas or [])} ({estado}).")
    conexao.logout()
    return 0


if __name__ == "__main__":
    sys.exit(principal())
