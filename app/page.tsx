import Link from "next/link";

import { Wordmark } from "@/components/wordmark";
import { isDemo, repositoryUrl } from "@/lib/demo/mode";
import { roadmap, site, units } from "@/lib/site";

/** Leve inclinação das etiquetas, como ficam penduradas no trilho. */
const tilt = ["-1.6deg", "1.1deg", "-0.6deg", "1.5deg", "-1.1deg", "0.7deg"];

const journey = [
  {
    title: "Recebimento",
    text: "O currículo chega pelo WhatsApp ou e-mail da rede, ou é enviado pela própria equipe de RH.",
  },
  {
    title: "Arquivo guardado",
    text: "O documento original é armazenado com segurança antes de qualquer análise.",
  },
  {
    title: "Leitura com IA",
    text: "Experiência, formação e competências são organizadas, indicando o que não foi encontrado.",
  },
  {
    title: "Revisão humana",
    text: "A equipe confere os dados e decide. A IA apoia, nunca contrata nem descarta ninguém.",
  },
  {
    title: "Processo seletivo",
    text: "Cada unidade conduz suas vagas, entrevistas e avaliações de forma independente.",
  },
];

/** Como o projeto foi construído (demonstração pública, D-65). */
const stack = [
  { title: "Painel", text: "Next.js 16, React 19 e TypeScript, com telas para computador e celular." },
  { title: "Banco e segurança", text: "Supabase (PostgreSQL) com Row Level Security: o isolamento entre lojas é regra do banco." },
  { title: "Inteligência artificial", text: "Serviço em Python que lê currículos (PDF, Word e foto) e compara com a vaga por critérios explicados." },
  { title: "Automação", text: "n8n recebe currículos por e-mail e entrega ao serviço, sem digitação manual." },
  { title: "Qualidade", text: "Mais de 350 testes automáticos: regras do banco, telas, permissões por perfil e o serviço de IA." },
];

const principles = [
  {
    title: "Cada loja vê o que é dela",
    text: "Entrevistas, avaliações e observações de uma unidade não aparecem para as outras. O isolamento é garantido no banco de dados, não só na tela.",
  },
  {
    title: "Critérios profissionais",
    text: "A compatibilidade com a vaga considera experiência, formação e requisitos. Idade, gênero, raça, religião e outros atributos pessoais não entram na conta.",
  },
  {
    title: "Dados protegidos",
    text: "Currículos são dados pessoais. O acesso é registrado, os documentos nunca ficam em links públicos e o tratamento segue a LGPD.",
  },
];

export default function Home() {
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Wordmark />
          <div className="flex items-center gap-4">
            <p className="hidden text-sm text-ink-soft sm:block">
              {isDemo ? "Demonstração com dados fictícios" : `Uso interno da ${site.organization}`}
            </p>
            <Link
              href="/entrar"
              className="rounded-md bg-tag px-4 py-2 text-sm font-bold text-tag-ink hover:brightness-95"
            >
              {isDemo ? "Testar a demonstração" : "Entrar"}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 pt-12 pb-6 sm:px-6 sm:pt-20">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm text-ink-soft">
            <span aria-hidden="true" className="size-2 rounded-full bg-offer" />
            {isDemo
              ? "Projeto real, construído do zero"
              : `Em construção: fase ${roadmap.currentPhase} de ${roadmap.totalPhases}`}
          </p>
          <h1 className="font-display max-w-4xl text-5xl leading-[0.95] font-extrabold text-balance sm:text-7xl">
            O recrutamento das seis lojas em um só lugar.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            O {site.name} reúne os currículos recebidos pela rede, organiza o banco de
            talentos e ajuda cada unidade a encontrar as pessoas certas para suas vagas.
          </p>
          {isDemo ? (
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/entrar" className="rounded-md bg-tag px-5 py-3 font-bold text-tag-ink hover:brightness-95">
                Testar a demonstração
              </Link>
              {repositoryUrl ? (
                <a
                  href={repositoryUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md border-2 border-ink px-5 py-3 font-bold hover:bg-sunken"
                >
                  Ver o código no GitHub
                </a>
              ) : null}
            </div>
          ) : null}
        </section>

        <section aria-labelledby="unidades" className="mx-auto max-w-6xl px-4 pt-10 pb-16 sm:px-6">
          <h2 id="unidades" className="sr-only">
            Unidades da rede
          </h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-6">
            {units.map((unit, i) => (
              <li key={unit.code} className="flex flex-col items-center">
                <div aria-hidden="true" className="-mx-2 h-2.5 self-stretch bg-rail" />
                <div aria-hidden="true" className="h-4 w-1.5 bg-rail" />
                <article
                  className="w-full origin-top rounded-md bg-tag px-4 pt-4 pb-3 text-tag-ink shadow-[0_2px_0_rgb(0_0_0/0.12)]"
                  style={{ rotate: tilt[i] }}
                >
                  <p className="text-sm font-semibold">Unidade</p>
                  <p className="font-display text-6xl leading-none font-black tabular-nums">
                    {unit.code}
                  </p>
                  <p className="mt-2 min-h-10 text-base leading-tight font-bold">{unit.name}</p>
                  <div
                    aria-hidden="true"
                    className="mt-3 h-6 opacity-80"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 4px, currentColor 4px 5px, transparent 5px 8px, currentColor 8px 11px, transparent 11px 13px)",
                    }}
                  />
                </article>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-sm text-ink-soft">
            Três lojas em Samambaia, duas em Ceilândia e uma no Recanto das Emas.
          </p>
        </section>

        <section aria-labelledby="percurso" className="border-y border-line">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2
              id="percurso"
              className="font-display text-4xl leading-none font-extrabold sm:text-5xl"
            >
              Do currículo recebido ao processo seletivo
            </h2>
            <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
              {journey.map((step, i) => (
                <li key={step.title} className="border-t-4 border-ink pt-4">
                  <p className="font-display text-3xl leading-none font-black tabular-nums">
                    {i + 1}
                  </p>
                  <h3 className="mt-3 text-lg font-bold">{step.title}</h3>
                  <p className="mt-2 leading-relaxed text-ink-soft">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="principios" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2
            id="principios"
            className="font-display text-4xl leading-none font-extrabold sm:text-5xl"
          >
            Como a plataforma trabalha
          </h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3">
            {principles.map((item) => (
              <div key={item.title}>
                <h3 className="text-xl font-bold">{item.title}</h3>
                <p className="mt-3 leading-relaxed text-ink-soft">{item.text}</p>
              </div>
            ))}
          </div>
        </section>

        {isDemo ? (
          <section aria-labelledby="sobre" className="bg-tag text-tag-ink">
            <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
              <h2 id="sobre" className="font-display text-4xl leading-none font-extrabold">
                Sobre o projeto
              </h2>
              <p className="mt-4 max-w-3xl text-lg leading-relaxed">
                O SuperRH Intelligence é um sistema real, em desenvolvimento para {site.organization}, construído do
                zero: do levantamento das regras de negócio ao banco de dados, à inteligência artificial, aos testes e à
                publicação. Esta demonstração usa somente pessoas e dados inventados.
              </p>
              <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
                {stack.map((item) => (
                  <li key={item.title} className="border-t-4 border-tag-ink pt-3">
                    <h3 className="font-bold">{item.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed">{item.text}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : (
          <section aria-labelledby="andamento" className="bg-tag text-tag-ink">
            <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 sm:px-6 md:grid-cols-[1fr_1.4fr] md:items-center">
              <div>
                <h2
                  id="andamento"
                  className="font-display text-4xl leading-none font-extrabold"
                >
                  Andamento
                </h2>
                <p className="mt-3 leading-relaxed">
                  Fase {roadmap.currentPhase} de {roadmap.totalPhases}:{" "}
                  {roadmap.currentPhaseName.toLowerCase()}.
                </p>
              </div>
              <div
                role="img"
                aria-label={`Fase ${roadmap.currentPhase} de ${roadmap.totalPhases} do desenvolvimento`}
                className="grid grid-cols-10 gap-1.5"
              >
                {Array.from({ length: roadmap.totalPhases }, (_, i) => (
                  <span
                    key={i}
                    className={`h-4 rounded-sm ${
                      i < roadmap.currentPhase ? "bg-tag-ink" : "border-2 border-tag-ink/40"
                    }`}
                  />
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      <footer>
        <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-ink-soft sm:px-6">
          {isDemo
            ? `${site.name}. Demonstração pública com dados fictícios de um projeto real para ${site.organization}.`
            : `${site.name}. Plataforma interna da ${site.organization}, Distrito Federal.`}
        </div>
      </footer>
    </>
  );
}
