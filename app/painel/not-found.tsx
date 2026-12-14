import Link from "next/link";

/** Página inexistente ou sem acesso dentro do painel: a mesma resposta nos dois casos. */
export default function PanelNotFound() {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <p className="text-sm font-semibold text-ink-soft">Erro 404</p>
      <h1 className="font-display text-4xl leading-tight font-extrabold">Página não encontrada.</h1>
      <p className="text-ink-soft">
        O endereço não existe ou não está disponível para o seu perfil. Cada pessoa vê apenas os dados da própria
        unidade.
      </p>
      <div>
        <Link
          href="/painel"
          className="inline-flex rounded-md bg-tag px-4 py-2.5 text-sm font-bold text-tag-ink hover:brightness-95"
        >
          Voltar ao painel
        </Link>
      </div>
    </div>
  );
}
