/**
 * Conjunto FICTÍCIO da demonstração pública (Fase 10, Parte B; D-59, D-60, D-65).
 *
 * Gera, a cada restauração, os dados que public.demo_restore grava de uma vez:
 * equipe, candidatos, currículos, vagas em várias situações, funil com histórico,
 * entrevistas, avaliações e análises da IA já prontas. As datas são relativas ao
 * momento da restauração, para os indicadores parecerem vivos.
 *
 * As notas das comparações usam a mesma fórmula do serviço real
 * (backend/superrh/pontuacao.py): pesos v1, média ponderada e teto de 40 quando
 * falta um requisito obrigatório.
 *
 * Arquivo sem dependências: também roda direto no Node (testes e scripts).
 */

export type DemoContext = {
  now: Date;
  units: Record<string, string>; // código → id
  regions: Record<string, string>; // nome → id
  positions: Record<string, string>; // nome → id
  stages: Record<string, string>; // nome da etapa padrão → id
  users: Record<string, string>; // chave da pessoa → id no Auth
};

type Level =
  | "fundamental_incompleto"
  | "fundamental_completo"
  | "medio_incompleto"
  | "medio_completo"
  | "tecnico"
  | "superior_incompleto"
  | "superior_completo";

/* ---------------------------------------------------------------------------
 * Pessoas (entrada sem senha) e unidades
 * ------------------------------------------------------------------------- */

export const DEMO_EMAIL_PREFIX = "superrh.demo.publica.";

export type DemoPersona = {
  key: string;
  name: string;
  role: "admin_geral" | "admin_unidade" | "rh";
  unit: string | null;
  /** Aparece na tela de entrada como opção de acesso. */
  login?: { title: string; description: string };
};

export const demoPersonas: DemoPersona[] = [
  {
    key: "geral",
    name: "Helena Prado (Fictício)",
    role: "admin_geral",
    unit: null,
    login: { title: "Admin geral", description: "Vê a rede toda: unidades, recebimentos, indicadores consolidados." },
  },
  {
    key: "resp01",
    name: "Marcos Azevedo (Fictício)",
    role: "admin_unidade",
    unit: "01",
    login: { title: "Responsável da Unidade 01", description: "Gerencia vagas, equipe e etapas da própria unidade." },
  },
  {
    key: "rh01",
    name: "Juliana Castro (Fictício)",
    role: "rh",
    unit: "01",
    login: { title: "RH da Unidade 01", description: "Conduz os processos: funil, entrevistas e avaliações." },
  },
  {
    key: "rh04",
    name: "Thiago Ramos (Fictício)",
    role: "rh",
    unit: "04",
    login: { title: "RH da Unidade 04", description: "Outra unidade: compare e veja que os dados não se misturam." },
  },
  { key: "rh01b", name: "Rafael Nunes (Fictício)", role: "rh", unit: "01" },
  { key: "resp04", name: "Sandra Oliveira (Fictício)", role: "admin_unidade", unit: "04" },
  { key: "rh05", name: "Fernanda Rocha (Fictício)", role: "rh", unit: "05" },
  { key: "resp06", name: "Gustavo Pires (Fictício)", role: "admin_unidade", unit: "06" },
  { key: "rh02", name: "Diego Martins (Fictício)", role: "rh", unit: "02" },
];

export const demoEmail = (key: string) => `${DEMO_EMAIL_PREFIX}${key}@example.com`;

/** Nomes genéricos das lojas (D-66: o cliente não é identificado na demonstração). */
export const demoUnitNames: Record<string, string> = {
  "01": "Samambaia I",
  "02": "Samambaia II",
  "03": "Samambaia III",
  "04": "Ceilândia I",
  "05": "Ceilândia II",
  "06": "Recanto das Emas",
};

const regionUnits: Record<string, string[]> = {
  Samambaia: ["01", "02", "03"],
  Ceilândia: ["04", "05"],
  "Sol Nascente/Pôr do Sol": ["04", "05"],
  "Recanto das Emas": ["06"],
  "Riacho Fundo II": ["06"],
};

/* ---------------------------------------------------------------------------
 * Candidatos fictícios
 * ------------------------------------------------------------------------- */

type Experience = { empresa: string; cargo: string; inicio: string; fim: string | null; atividades: string[] };

export type DemoCandidate = {
  n: number;
  name: string;
  phone: string;
  regionDeclared: string;
  region: string | null; // região oficial; null = não identificada
  regionStatus: "identificada" | "ambigua" | "nao_identificada";
  position: string;
  by: string; // quem cadastrou
  channel: "upload" | "email" | "whatsapp";
  daysAgo: number;
  duplicateOf?: number;
  cv?: {
    level: Level;
    education: string;
    availability: string;
    experiences: Experience[];
    courses: { nome: string; horas: number; ano: number }[];
    skills: string[];
    summary: string;
    missing: string[];
  };
  note?: { by: string; body: string };
};

export const demoCandidates: DemoCandidate[] = [
  {
    n: 1, name: "Ana Beatriz Moura (Fictício)", phone: "(61) 90000-0101", regionDeclared: "Samambaia Sul", region: "Samambaia",
    regionStatus: "identificada", position: "Operadora de caixa", by: "rh01", channel: "upload", daysAgo: 40,
    cv: {
      level: "medio_completo", education: "Ensino médio completo (2018)", availability: "Fins de semana e feriados; turno da tarde",
      experiences: [
        { empresa: "Mercado Bom Preço (fictício)", cargo: "Operadora de caixa", inicio: "2021-03", fim: null,
          atividades: ["Abertura e fechamento de caixa", "Troco, cartão e PIX", "Atendimento no check-out"] },
        { empresa: "Lanchonete Sabor (fictícia)", cargo: "Atendente", inicio: "2019-02", fim: "2021-02", atividades: ["Atendimento ao público"] },
      ],
      courses: [{ nome: "Atendimento ao cliente", horas: 20, ano: 2020 }, { nome: "Operação de PDV", horas: 16, ano: 2021 }],
      skills: ["Comunicação", "Agilidade", "Trabalho em equipe"], missing: ["Pretensão salarial"],
      summary: "Operadora de caixa com quase 4 anos em supermercado, acostumada a fechamento de caixa e pagamentos eletrônicos.",
    },
    note: { by: "rh01", body: "Disponível para o turno da tarde. Já trabalhou em mercado de bairro." },
  },
  {
    n: 2, name: "Carlos Eduardo Lima (Fictício)", phone: "(61) 90000-0102", regionDeclared: "QR 403 Samambaia Norte", region: "Samambaia",
    regionStatus: "identificada", position: "Repositor", by: "geral", channel: "email", daysAgo: 52,
    cv: {
      level: "fundamental_completo", education: "Ensino fundamental completo", availability: "Manhã ou noite",
      experiences: [{ empresa: "Atacado Exemplo (fictício)", cargo: "Repositor", inicio: "2020-06", fim: "2024-08",
        atividades: ["Reposição de gôndolas", "Conferência de validade", "Organização do estoque"] }],
      courses: [], skills: ["Organização", "Atenção à validade"], missing: ["Cursos", "Pretensão salarial"],
      summary: "Repositor com 4 anos em atacado, focado em organização e controle de validade.",
    },
  },
  {
    n: 3, name: "Bianca Ferreira (Fictício)", phone: "(61) 90000-0103", regionDeclared: "Samambaia", region: "Samambaia",
    regionStatus: "identificada", position: "Operadora de caixa", by: "rh01", channel: "whatsapp", daysAgo: 16,
    cv: {
      level: "medio_completo", education: "Ensino médio completo (2022)", availability: "Segunda a sexta, manhã e tarde",
      experiences: [{ empresa: "Farmácia Saúde (fictícia)", cargo: "Atendente de caixa", inicio: "2023-01", fim: null,
        atividades: ["Recebimento em dinheiro e cartão", "Atendimento ao cliente"] }],
      courses: [{ nome: "Excel básico", horas: 20, ano: 2022 }], skills: ["Simpatia", "Organização"], missing: ["Disponibilidade aos fins de semana"],
      summary: "Atendente de caixa em farmácia há 2 anos; disponível só em dias úteis.",
    },
  },
  {
    n: 4, name: "Diego Souza (Fictício)", phone: "(61) 90000-0104", regionDeclared: "Samambaia Norte", region: "Samambaia",
    regionStatus: "identificada", position: "Fiscal de loja", by: "rh02", channel: "upload", daysAgo: 48,
    cv: {
      level: "medio_completo", education: "Ensino médio completo (2016)", availability: "Qualquer turno",
      experiences: [{ empresa: "Loja de Departamentos Centro (fictícia)", cargo: "Fiscal de prevenção de perdas", inicio: "2019-04", fim: "2025-01",
        atividades: ["Ronda no salão de vendas", "Acompanhamento de câmeras", "Abordagem preventiva"] }],
      courses: [{ nome: "Prevenção de perdas no varejo", horas: 24, ano: 2020 }], skills: ["Observação", "Comunicação", "Discrição"], missing: [],
      summary: "Fiscal de prevenção de perdas com 6 anos em varejo.",
    },
  },
  {
    n: 5, name: "Fernanda Lima (Fictício)", phone: "(61) 90000-0105", regionDeclared: "Samambaia Sul", region: "Samambaia",
    regionStatus: "identificada", position: "Atendente de padaria", by: "rh01b", channel: "upload", daysAgo: 9,
  },
  {
    n: 6, name: "Daniela Freitas (Fictício)", phone: "(61) 90000-0106", regionDeclared: "Ceilandia", region: "Ceilândia",
    regionStatus: "identificada", position: "Açougueira", by: "rh04", channel: "upload", daysAgo: 30,
    cv: {
      level: "medio_completo", education: "Ensino médio completo (2015)", availability: "Segunda a sábado",
      experiences: [
        { empresa: "Açougue Boi Bom (fictício)", cargo: "Açougueira", inicio: "2022-01", fim: null,
          atividades: ["Cortes bovinos e suínos", "Porcionamento", "Atendimento no balcão"] },
        { empresa: "Supermercado Vizinho (fictício)", cargo: "Auxiliar de açougue", inicio: "2019-03", fim: "2021-12", atividades: ["Limpeza e preparo"] },
      ],
      courses: [{ nome: "Manipulação de alimentos", horas: 8, ano: 2022 }, { nome: "Boas práticas em açougue", horas: 12, ano: 2023 }],
      skills: ["Higiene", "Atendimento", "Uso de faca e serra"], missing: [],
      summary: "Açougueira com quase 6 anos na área, com cursos de manipulação de alimentos.",
    },
    note: { by: "rh04", body: "Experiência de 3 anos em açougue. Prefere trabalhar na unidade Ceilândia I." },
  },
  {
    n: 7, name: "Henrique Alves (Fictício)", phone: "(61) 90000-0107", regionDeclared: "Sol Nascente", region: "Sol Nascente/Pôr do Sol",
    regionStatus: "identificada", position: "Repositor", by: "rh05", channel: "email", daysAgo: 12,
    cv: {
      level: "medio_completo", education: "Ensino médio completo (2020)", availability: "Qualquer turno",
      experiences: [{ empresa: "Mercado Ponto Certo (fictício)", cargo: "Repositor", inicio: "2023-01", fim: null,
        atividades: ["Reposição e precificação", "Organização de corredores"] }],
      courses: [{ nome: "Atendimento ao cliente", horas: 20, ano: 2023 }], skills: ["Organização", "Trabalho em equipe"], missing: ["Pretensão salarial"],
      summary: "Repositor há 2 anos em mercado de bairro.",
    },
  },
  {
    n: 8, name: "Mariana Teles (Fictício)", phone: "(61) 90000-0108", regionDeclared: "Ceilândia Norte", region: "Ceilândia",
    regionStatus: "identificada", position: "Operadora de caixa", by: "geral", channel: "upload", daysAgo: 70,
    cv: {
      level: "superior_incompleto", education: "Superior incompleto em Administração (cursando)", availability: "Manhã e tarde",
      experiences: [
        { empresa: "Supermercado Economia (fictício)", cargo: "Operadora de caixa", inicio: "2020-05", fim: "2025-10",
          atividades: ["Atendimento e sangria de caixa", "Conferência de cupons"] },
        { empresa: "Loja Moda Fácil (fictícia)", cargo: "Vendedora", inicio: "2018-01", fim: "2020-04", atividades: ["Vendas e vitrine"] },
      ],
      courses: [{ nome: "Excel básico", horas: 20, ano: 2021 }], skills: ["Comunicação", "Liderança", "Resolução de problemas"], missing: [],
      summary: "Operadora de caixa com 5 anos de supermercado e liderança informal da equipe de frente de caixa.",
    },
  },
  {
    n: 9, name: "Paulo Henrique Dias (Fictício)", phone: "(61) 90000-0109", regionDeclared: "Ceilândia", region: "Ceilândia",
    regionStatus: "identificada", position: "Açougueiro", by: "resp04", channel: "whatsapp", daysAgo: 14,
    cv: {
      level: "fundamental_completo", education: "Ensino fundamental completo", availability: "Segunda a sábado",
      experiences: [{ empresa: "Frigorífico Regional (fictício)", cargo: "Auxiliar de desossa", inicio: "2024-02", fim: null, atividades: ["Desossa e limpeza"] }],
      courses: [], skills: ["Força física", "Pontualidade"], missing: ["Experiência em atendimento no balcão"],
      summary: "Auxiliar de desossa há 1 ano, sem atendimento ao público.",
    },
  },
  {
    n: 10, name: "Renata Gomes (Fictício)", phone: "(61) 90000-0110", regionDeclared: "Ceilândia Sul", region: "Ceilândia",
    regionStatus: "identificada", position: "Estoquista", by: "rh05", channel: "upload", daysAgo: 58,
    cv: {
      level: "medio_completo", education: "Ensino médio completo (2019)", availability: "Manhã",
      experiences: [{ empresa: "Distribuidora Central (fictícia)", cargo: "Estoquista", inicio: "2021-08", fim: null, atividades: ["Recebimento de mercadorias", "Inventário"] }],
      courses: [{ nome: "Operador de empilhadeira", horas: 40, ano: 2022 }], skills: ["Organização", "Controle de estoque"], missing: [],
      summary: "Estoquista com curso de empilhadeira e 3 anos em distribuidora.",
    },
  },
  {
    n: 11, name: "Eduardo Santos (Fictício)", phone: "(61) 90000-0111", regionDeclared: "Recanto das Emas - DF", region: "Recanto das Emas",
    regionStatus: "identificada", position: "Padeiro", by: "resp06", channel: "upload", daysAgo: 35,
    cv: {
      level: "medio_incompleto", education: "Ensino médio incompleto", availability: "Madrugada",
      experiences: [{ empresa: "Padaria Pão Quente (fictícia)", cargo: "Padeiro", inicio: "2018-04", fim: null,
        atividades: ["Produção de pão francês e doces", "Controle de fornos e fermentação"] }],
      courses: [{ nome: "Panificação básica", horas: 40, ano: 2017 }], skills: ["Pontualidade", "Produção em escala", "Higiene"], missing: [],
      summary: "Padeiro com 7 anos de experiência em produção de madrugada.",
    },
  },
  {
    n: 12, name: "Gabriela Rocha (Fictício)", phone: "(61) 90000-0112", regionDeclared: "Riacho Fundo 2", region: "Riacho Fundo II",
    regionStatus: "identificada", position: "Atendente de padaria", by: "resp06", channel: "email", daysAgo: 22,
    cv: {
      level: "medio_completo", education: "Ensino médio completo (2021)", availability: "Tarde e noite",
      experiences: [{ empresa: "Confeitaria Doce Lar (fictícia)", cargo: "Atendente", inicio: "2022-03", fim: null, atividades: ["Atendimento no balcão", "Fatiamento de frios"] }],
      courses: [{ nome: "Boas práticas de manipulação", horas: 8, ano: 2022 }], skills: ["Simpatia", "Agilidade"], missing: [],
      summary: "Atendente de confeitaria com 3 anos de balcão.",
    },
  },
  {
    n: 13, name: "Nicolas Pereira (Fictício)", phone: "(61) 90000-0113", regionDeclared: "Recanto", region: "Recanto das Emas",
    regionStatus: "identificada", position: "Confeiteiro", by: "geral", channel: "upload", daysAgo: 6,
    cv: {
      level: "tecnico", education: "Técnico em Gastronomia (2023)", availability: "Manhã",
      experiences: [{ empresa: "Buffet Festa Boa (fictício)", cargo: "Auxiliar de confeitaria", inicio: "2023-06", fim: null, atividades: ["Bolos e doces"] }],
      courses: [{ nome: "Confeitaria profissional", horas: 60, ano: 2023 }], skills: ["Criatividade", "Capricho"], missing: ["Experiência com panificação"],
      summary: "Técnico em gastronomia, auxiliar de confeitaria há 2 anos.",
    },
  },
  {
    n: 14, name: "Isabela Cardoso (Fictício)", phone: "(61) 90000-0114", regionDeclared: "Taguatinga", region: "Taguatinga",
    regionStatus: "identificada", position: "Fiscal de loja", by: "geral", channel: "email", daysAgo: 4,
  },
  {
    n: 15, name: "João Pedro Barros (Fictício)", phone: "(61) 90000-0115", regionDeclared: "Brasília", region: null,
    regionStatus: "ambigua", position: "Operador de caixa", by: "geral", channel: "whatsapp", daysAgo: 3,
  },
  {
    n: 16, name: "Ana B. Moura (Fictício)", phone: "61 90000 0101", regionDeclared: "Samambaia", region: "Samambaia",
    regionStatus: "identificada", position: "Caixa", by: "rh02", channel: "upload", daysAgo: 2, duplicateOf: 1,
  },
];

/* ---------------------------------------------------------------------------
 * Vagas e processos
 * ------------------------------------------------------------------------- */

type Move = { to: string; daysAgo: number; by: string; reason?: string };
type Match = {
  exp: number;
  comp: number | null;
  courses: number;
  required: ("atendido" | "sem_informacao" | "nao_atendido")[];
  desired?: ("atendido" | "sem_informacao" | "nao_atendido")[];
  strengths: string[];
  confirm?: string[];
  justification: string;
};
type Application = {
  candidate: number;
  daysAgo: number;
  by: string;
  moves?: Move[];
  match?: Match;
  interview?: { status: "marcada" | "realizada" | "cancelada" | "faltou"; daysAgo: number; by: string; interviewer: string; summary?: string };
  evaluation?: { by: string; rating: number; body: string; daysAgo: number };
};
type Job = {
  key: string;
  unit: string;
  by: string;
  position: string;
  title: string;
  description: string;
  required: string[];
  desired: string[];
  competencies: string[];
  education: Level | null;
  experience: string | null;
  status: "rascunho" | "aberta" | "pausada" | "encerrada";
  daysAgo: number;
  closed?: { daysAgo: number; reason: "preenchida" | "cancelada" | "outro" };
  applications: Application[];
};

/** Etapa extra criada pelo responsável da Unidade 04 (D-56). */
export const DEMO_UNIT_STAGE = { unit: "04", name: "Teste prático", position: 15 };

export const demoJobs: Job[] = [
  {
    key: "caixa01", unit: "01", by: "resp01", position: "Operador(a) de caixa", status: "aberta", daysAgo: 18,
    title: "Operador(a) de caixa — turno da tarde",
    description: "Atendimento no caixa, conferência de troco e organização do check-out.",
    required: ["Ensino médio completo", "Disponibilidade aos fins de semana"], desired: ["Experiência com PDV"],
    competencies: ["Atendimento ao cliente", "Atenção a detalhes"], education: "medio_completo", experience: "6 meses em atendimento",
    applications: [
      {
        candidate: 1, daysAgo: 15, by: "rh01", moves: [{ to: "Entrevista", daysAgo: 9, by: "rh01" }],
        match: { exp: 92, comp: 85, courses: 90, required: ["atendido", "atendido"], desired: ["atendido"],
          strengths: ["Quase 4 anos como operadora de caixa em supermercado", "Disponível aos fins de semana", "Curso de operação de PDV"],
          justification: "Perfil muito aderente: experiência direta na função, disponibilidade compatível e curso de PDV." },
        interview: { status: "realizada", daysAgo: 7, by: "rh01", interviewer: "rh01", summary: "Comunicação clara, conhece fechamento de caixa e PIX. Pode começar em 15 dias." },
        evaluation: { by: "rh01", rating: 4, body: "Boa postura no atendimento simulado.", daysAgo: 7 },
      },
      {
        candidate: 3, daysAgo: 12, by: "rh01",
        moves: [{ to: "Reprovado", daysAgo: 5, by: "rh01", reason: "Sem disponibilidade aos fins de semana" }],
        match: { exp: 70, comp: 75, courses: 40, required: ["atendido", "nao_atendido"], desired: ["sem_informacao"],
          strengths: ["Experiência com recebimento em caixa"], justification: "Tem experiência de caixa, mas declara disponibilidade só em dias úteis, requisito obrigatório da vaga." },
      },
      {
        candidate: 2, daysAgo: 4, by: "rh01b",
        match: { exp: 35, comp: 60, courses: 0, required: ["nao_atendido", "sem_informacao"], desired: ["nao_atendido"],
          strengths: ["Experiência em supermercado"], justification: "Experiência é em reposição, não em caixa, e a escolaridade está abaixo do pedido." },
      },
      { candidate: 5, daysAgo: 1, by: "rh01" },
    ],
  },
  {
    key: "repositor01", unit: "01", by: "rh01", position: "Repositor(a)", status: "rascunho", daysAgo: 2,
    title: "Repositor(a) noturno", description: "Reposição de gôndolas no período noturno.",
    required: ["Disponibilidade noturna"], desired: [], competencies: ["Organização"], education: null, experience: null, applications: [],
  },
  {
    key: "repositorManha01", unit: "01", by: "resp01", position: "Repositor(a)", status: "encerrada", daysAgo: 50,
    closed: { daysAgo: 20, reason: "preenchida" },
    title: "Repositor(a) — turno da manhã", description: "Reposição, precificação e controle de validade.",
    required: ["Disponibilidade pela manhã"], desired: ["Experiência em supermercado"], competencies: ["Organização"],
    education: "fundamental_completo", experience: "6 meses",
    applications: [
      {
        candidate: 2, daysAgo: 46, by: "rh01",
        moves: [{ to: "Entrevista", daysAgo: 40, by: "rh01" }, { to: "Aprovado", daysAgo: 21, by: "resp01" }],
        match: { exp: 90, comp: 80, courses: 0, required: ["atendido"], desired: ["atendido"],
          strengths: ["4 anos como repositor", "Controle de validade"], justification: "Experiência direta e disponibilidade compatível." },
        interview: { status: "realizada", daysAgo: 38, by: "rh01", interviewer: "resp01", summary: "Conhece rotina de reposição e FIFO." },
        evaluation: { by: "resp01", rating: 5, body: "Muito organizado; indicado para a vaga.", daysAgo: 38 },
      },
      {
        candidate: 4, daysAgo: 44, by: "rh01b",
        moves: [{ to: "Desistente", daysAgo: 33, by: "rh01b", reason: "Aceitou outra proposta" }],
        match: { exp: 40, comp: 70, courses: 30, required: ["atendido"], desired: ["sem_informacao"],
          strengths: ["Experiência em varejo"], justification: "Experiência em varejo, mas em outra função." },
      },
    ],
  },
  {
    key: "fiscal02", unit: "02", by: "rh02", position: "Fiscal de loja", status: "aberta", daysAgo: 25,
    title: "Fiscal de loja", description: "Acompanhamento do salão de vendas e prevenção de perdas.",
    required: ["Ensino médio completo"], desired: ["Curso de prevenção de perdas"], competencies: ["Observação", "Comunicação"],
    education: "medio_completo", experience: "1 ano",
    applications: [
      {
        candidate: 4, daysAgo: 20, by: "rh02", moves: [{ to: "Entrevista", daysAgo: 3, by: "rh02" }],
        match: { exp: 95, comp: 90, courses: 100, required: ["atendido"], desired: ["atendido"],
          strengths: ["6 anos em prevenção de perdas", "Curso específico da área"], justification: "Perfil plenamente aderente." },
        interview: { status: "marcada", daysAgo: -2, by: "rh02", interviewer: "rh02" },
      },
      {
        candidate: 1, daysAgo: 10, by: "rh02",
        match: { exp: 30, comp: 65, courses: 20, required: ["atendido"], desired: ["nao_atendido"],
          strengths: ["Experiência em atendimento"], justification: "Boa comunicação, mas sem experiência em prevenção de perdas." },
      },
    ],
  },
  {
    key: "acougue04", unit: "04", by: "resp04", position: "Açougueiro(a)", status: "aberta", daysAgo: 21,
    title: "Açougueiro(a)", description: "Cortes, porcionamento e atendimento no balcão do açougue.",
    required: ["Experiência em açougue"], desired: ["Curso de manipulação de alimentos"], competencies: ["Higiene", "Atendimento"],
    education: "fundamental_completo", experience: "1 ano em açougue",
    applications: [
      {
        candidate: 6, daysAgo: 19, by: "rh04",
        moves: [{ to: "Entrevista", daysAgo: 14, by: "rh04" }, { to: DEMO_UNIT_STAGE.name, daysAgo: 6, by: "resp04" }],
        match: { exp: 95, comp: 90, courses: 100, required: ["atendido"], desired: ["atendido"],
          strengths: ["Quase 6 anos em açougue", "Cursos de manipulação de alimentos", "Atendimento no balcão"],
          justification: "Atende ao obrigatório e ao desejável, com experiência bem acima do pedido." },
        interview: { status: "realizada", daysAgo: 12, by: "rh04", interviewer: "resp04", summary: "Domina cortes e normas de higiene. Agendado teste prático." },
        evaluation: { by: "resp04", rating: 5, body: "Excelente conhecimento técnico.", daysAgo: 12 },
      },
      {
        candidate: 9, daysAgo: 11, by: "rh04", moves: [{ to: "Entrevista", daysAgo: 8, by: "rh04" }],
        match: { exp: 55, comp: 40, courses: 0, required: ["atendido"], desired: ["nao_atendido"],
          strengths: ["Experiência com desossa"], confirm: ["Confirmar experiência de atendimento no balcão"],
          justification: "Tem experiência com carne, mas em frigorífico e sem atendimento ao público." },
        interview: { status: "faltou", daysAgo: 5, by: "rh04", interviewer: "rh04" },
      },
    ],
  },
  {
    key: "caixa04", unit: "04", by: "resp04", position: "Operador(a) de caixa", status: "encerrada", daysAgo: 65,
    closed: { daysAgo: 27, reason: "preenchida" },
    title: "Operador(a) de caixa — manhã", description: "Atendimento e fechamento de caixa no turno da manhã.",
    required: ["Ensino médio completo"], desired: ["Experiência com PDV"], competencies: ["Atendimento ao cliente"],
    education: "medio_completo", experience: "6 meses",
    applications: [
      {
        candidate: 8, daysAgo: 60, by: "rh04",
        moves: [{ to: "Entrevista", daysAgo: 52, by: "rh04" }, { to: "Aprovado", daysAgo: 28, by: "resp04" }],
        match: { exp: 95, comp: 90, courses: 60, required: ["atendido"], desired: ["atendido"],
          strengths: ["5 anos como operadora de caixa", "Superior em andamento"], justification: "Experiência direta e escolaridade acima do pedido." },
        interview: { status: "realizada", daysAgo: 50, by: "rh04", interviewer: "rh04", summary: "Muito segura; já treinou colegas." },
        evaluation: { by: "rh04", rating: 5, body: "Contratação recomendada.", daysAgo: 50 },
      },
      // Ficou em andamento quando a vaga foi encerrada: aparece à parte nos indicadores (D-64).
      {
        candidate: 10, daysAgo: 40, by: "rh04",
        match: { exp: 20, comp: 50, courses: 40, required: ["atendido"], desired: ["nao_atendido"],
          strengths: ["Organização"], justification: "Experiência em estoque, não em caixa." },
      },
    ],
  },
  {
    key: "repositor05", unit: "05", by: "rh05", position: "Repositor(a)", status: "aberta", daysAgo: 10,
    title: "Repositor(a)", description: "Reposição e organização de corredores.",
    required: ["Disponibilidade de horário"], desired: ["Experiência em supermercado"], competencies: ["Organização"],
    education: null, experience: null,
    applications: [
      {
        candidate: 7, daysAgo: 8, by: "rh05",
        match: { exp: 85, comp: 80, courses: 60, required: ["atendido"], desired: ["atendido"],
          strengths: ["Repositor há 2 anos", "Disponível em qualquer turno"], justification: "Experiência direta e disponibilidade total." },
      },
      {
        candidate: 10, daysAgo: 7, by: "rh05", moves: [{ to: "Entrevista", daysAgo: 2, by: "rh05" }],
        match: { exp: 70, comp: 80, courses: 80, required: ["sem_informacao"], desired: ["sem_informacao"],
          strengths: ["Experiência com estoque", "Curso de empilhadeira"], confirm: ["Confirmar disponibilidade fora do turno da manhã"],
          justification: "Experiência próxima (estoque); disponibilidade a confirmar." },
        interview: { status: "marcada", daysAgo: -1, by: "rh05", interviewer: "rh05" },
      },
    ],
  },
  {
    key: "padeiro06", unit: "06", by: "resp06", position: "Padeiro(a)", status: "pausada", daysAgo: 30,
    title: "Padeiro(a) — madrugada", description: "Produção de pães e controle de fornos.",
    required: ["Experiência em panificação"], desired: [], competencies: ["Pontualidade"], education: null, experience: "1 ano",
    applications: [
      {
        candidate: 11, daysAgo: 28, by: "resp06", moves: [{ to: "Entrevista", daysAgo: 20, by: "resp06" }],
        match: { exp: 95, comp: 90, courses: 80, required: ["atendido"],
          strengths: ["7 anos como padeiro", "Experiência de madrugada"], justification: "Experiência longa e direta na função." },
        interview: { status: "realizada", daysAgo: 18, by: "resp06", interviewer: "resp06", summary: "Experiente; pediu para começar após o fim do aviso prévio." },
        evaluation: { by: "resp06", rating: 4, body: "Aguardando a reabertura da vaga.", daysAgo: 18 },
      },
      {
        candidate: 13, daysAgo: 5, by: "resp06",
        match: { exp: 40, comp: 70, courses: 90, required: ["nao_atendido"],
          strengths: ["Técnico em gastronomia"], justification: "Formação forte, mas a experiência é em confeitaria, não em panificação." },
      },
    ],
  },
  {
    key: "atendente06", unit: "06", by: "resp06", position: "Atendente de padaria", status: "aberta", daysAgo: 24,
    title: "Atendente de padaria", description: "Atendimento no balcão da padaria e fatiamento de frios.",
    required: ["Disponibilidade à tarde"], desired: ["Curso de boas práticas"], competencies: ["Atendimento ao cliente", "Agilidade"],
    education: "medio_completo", experience: null,
    applications: [
      {
        candidate: 12, daysAgo: 20, by: "resp06",
        moves: [{ to: "Entrevista", daysAgo: 15, by: "resp06" }, { to: "Aprovado", daysAgo: 6, by: "resp06" }],
        match: { exp: 85, comp: 90, courses: 100, required: ["atendido"], desired: ["atendido"],
          strengths: ["3 anos de balcão", "Curso de boas práticas"], justification: "Aderente ao balcão de padaria." },
        interview: { status: "realizada", daysAgo: 13, by: "resp06", interviewer: "resp06", summary: "Simpática e ágil no atendimento." },
        evaluation: { by: "resp06", rating: 4, body: "Aprovada; aguardando exame admissional.", daysAgo: 12 },
      },
    ],
  },
];

/* ---------------------------------------------------------------------------
 * Identificadores fixos e datas
 * ------------------------------------------------------------------------- */

const ids = { candidate: "c", resume: "d", job: "e", application: "f", analysis: "a", stage: "b" } as const;
/** UUID determinístico: o mesmo candidato tem sempre o mesmo id (e o mesmo arquivo). */
export function demoId(kind: keyof typeof ids, n: number): string {
  return `de000000-0000-4000-8000-${ids[kind]}${String(n).padStart(11, "0")}`;
}
export const demoResumeKey = (candidate: number) => `${demoId("candidate", candidate)}/curriculo-ficticio.pdf`;

const educationOrder: Level[] = [
  "fundamental_incompleto", "fundamental_completo", "medio_incompleto", "medio_completo", "tecnico", "superior_incompleto", "superior_completo",
];
const educationNames: Record<Level, string> = {
  fundamental_incompleto: "fundamental incompleto", fundamental_completo: "fundamental completo", medio_incompleto: "médio incompleto",
  medio_completo: "médio completo", tecnico: "técnico", superior_incompleto: "superior incompleto", superior_completo: "superior completo",
};

/* ---------------------------------------------------------------------------
 * Nota da comparação: mesma fórmula do serviço (pontuacao.py, critérios v1)
 * ------------------------------------------------------------------------- */

export const WEIGHTS_V1 = {
  experiencia_relacionada: 30, requisitos_obrigatorios: 25, requisitos_desejaveis: 15, competencias: 15, escolaridade: 10, cursos_certificacoes: 5,
} as const;
const CRITERIA_NAMES: Record<keyof typeof WEIGHTS_V1, string> = {
  experiencia_relacionada: "Experiência relacionada à função", requisitos_obrigatorios: "Requisitos obrigatórios",
  requisitos_desejaveis: "Requisitos desejáveis", competencias: "Competências", escolaridade: "Escolaridade",
  cursos_certificacoes: "Cursos e certificações",
};
const SITUATION_VALUE = { atendido: 1, sem_informacao: 0.5, nao_atendido: 0 } as const;
const CAP = 40;

export function scoreMatch(job: Job, candidate: DemoCandidate, match: Match) {
  const evidence = (situation: keyof typeof SITUATION_VALUE) =>
    situation === "atendido" ? "Consta no currículo." : situation === "nao_atendido" ? "O currículo indica o contrário." : "Não informado no currículo.";
  const required = job.required.map((requisito, i) => ({ requisito, situacao: match.required[i] ?? "sem_informacao", evidencia: evidence(match.required[i] ?? "sem_informacao") }));
  const desired = job.desired.map((requisito, i) => ({ requisito, situacao: match.desired?.[i] ?? "sem_informacao", evidencia: evidence(match.desired?.[i] ?? "sem_informacao") }));
  const avg = (items: { situacao: keyof typeof SITUATION_VALUE }[]) =>
    Math.round((items.reduce((sum, item) => sum + SITUATION_VALUE[item.situacao], 0) / items.length) * 100);

  let education: [number | null, string];
  const level = candidate.cv?.level;
  if (!job.education) education = [null, "A vaga não pede escolaridade."];
  else if (!level) education = [50, "Escolaridade não informada: confirmar."];
  else {
    const gap = educationOrder.indexOf(level) - educationOrder.indexOf(job.education);
    education = gap >= 0
      ? [100, `Tem ${educationNames[level]}; a vaga pede ${educationNames[job.education]}.`]
      : [gap === -1 ? 50 : 0, `Tem ${educationNames[level]}; a vaga pede ${educationNames[job.education]}.`];
  }

  const notes: Record<keyof typeof WEIGHTS_V1, [number | null, string, "modelo" | "codigo"]> = {
    experiencia_relacionada: [match.exp, candidate.cv?.summary ?? "Sem currículo lido.", "modelo"],
    requisitos_obrigatorios: required.length
      ? [avg(required), `${required.filter((r) => r.situacao === "atendido").length} de ${required.length} atendidos.`, "codigo"]
      : [null, "A vaga não lista requisitos obrigatórios.", "codigo"],
    requisitos_desejaveis: desired.length
      ? [avg(desired), `${desired.filter((r) => r.situacao === "atendido").length} de ${desired.length} atendidos.`, "codigo"]
      : [null, "A vaga não lista requisitos desejáveis.", "codigo"],
    competencias: job.competencies.length ? [match.comp, "Competências citadas no currículo comparadas às da vaga.", "modelo"] : [null, "A vaga não lista competências.", "codigo"],
    escolaridade: [education[0], education[1], "codigo"],
    cursos_certificacoes: [match.courses, candidate.cv?.courses.length ? `${candidate.cv.courses.length} curso(s) informado(s).` : "Nenhum curso informado.", "modelo"],
  };

  let sum = 0;
  let weights = 0;
  const criterios = (Object.keys(WEIGHTS_V1) as (keyof typeof WEIGHTS_V1)[]).map((key) => {
    const [nota, justificativa, origem] = notes[key];
    const peso = WEIGHTS_V1[key];
    if (nota !== null) {
      sum += peso * nota;
      weights += peso;
    }
    return { criterio: key, nome: CRITERIA_NAMES[key], peso, nota, incluido: nota !== null, origem, justificativa };
  });
  const computed = weights ? Math.round((sum / weights) * 10) / 10 : 0;
  const missing = required.filter((item) => item.situacao === "nao_atendido").map((item) => item.requisito);
  const capped = missing.length > 0 && computed > CAP;
  const score = capped ? CAP : computed;

  const confirm = [...(match.confirm ?? [])];
  for (const item of [...required, ...desired]) {
    if (item.situacao === "sem_informacao") confirm.push(`Confirmar: ${item.requisito}`);
  }
  if (education[0] === 50) confirm.push(education[1]);

  return {
    score,
    result: {
      score,
      score_sem_teto: computed,
      teto_aplicado: capped,
      requisitos_obrigatorios_nao_atendidos: missing,
      criterios,
      requisitos_obrigatorios: required,
      requisitos_desejaveis: desired,
      pontos_fortes: match.strengths,
      pontos_a_confirmar: confirm,
      informacoes_ausentes: candidate.cv?.missing ?? [],
      justificativa: match.justification,
      fonte: "extracao",
    },
  };
}

/* ---------------------------------------------------------------------------
 * Conjunto completo para public.demo_restore
 * ------------------------------------------------------------------------- */

export function buildDemoDataset(ctx: DemoContext) {
  const at = (daysAgo: number, hour = 10) => {
    const date = new Date(ctx.now.getTime() - daysAgo * 86_400_000);
    date.setUTCHours(hour + 3, 0, 0, 0); // horário de Brasília
    return date.toISOString();
  };
  const user = (key: string) => {
    const id = ctx.users[key];
    if (!id) throw new Error(`Pessoa fictícia sem conta: ${key}`);
    return id;
  };
  const unit = (code: string) => {
    const id = ctx.units[code];
    if (!id) throw new Error(`Unidade ${code} não encontrada.`);
    return id;
  };
  const personaUnit = (key: string) => demoPersonas.find((p) => p.key === key)?.unit ?? null;
  const unitStageId = demoId("stage", 1);
  const stage = (name: string) => {
    if (name === DEMO_UNIT_STAGE.name) return unitStageId;
    const id = ctx.stages[name];
    if (!id) throw new Error(`Etapa padrão "${name}" não encontrada.`);
    return id;
  };

  const profiles = demoPersonas.map((p) => ({
    id: user(p.key), email: demoEmail(p.key), full_name: p.name, role: p.role, unit_id: p.unit ? unit(p.unit) : null,
  }));

  const unitRegions = Object.entries(regionUnits).flatMap(([region, codes]) =>
    ctx.regions[region] ? codes.map((code) => ({ unit_id: unit(code), region_id: ctx.regions[region] })) : [],
  );

  const candidates = demoCandidates.map((c) => ({
    id: demoId("candidate", c.n),
    full_name: c.name,
    email: `${DEMO_EMAIL_PREFIX}candidato.${String(c.n).padStart(2, "0")}@example.com`,
    phone: c.phone,
    region_declared: c.regionDeclared,
    region_id: c.region ? (ctx.regions[c.region] ?? null) : null,
    region_status: c.region && ctx.regions[c.region] ? c.regionStatus : c.regionStatus === "identificada" ? "nao_identificada" : c.regionStatus,
    desired_position: c.position,
    registered_channel: c.channel,
    registered_by: user(c.by),
    registered_unit_id: personaUnit(c.by) ? unit(personaUnit(c.by)!) : null,
    duplicate_suspect: Boolean(c.duplicateOf),
    created_at: at(c.daysAgo, 9),
  }));

  const candidateUnits = demoCandidates.flatMap((c) =>
    (c.region ? (regionUnits[c.region] ?? []) : []).map((code) => ({
      candidate_id: demoId("candidate", c.n), unit_id: unit(code), source: "regiao", made_available_at: at(c.daysAgo, 9), made_available_by: null,
    })),
  );

  const withCv = demoCandidates.filter((c) => c.cv);
  const resumes = withCv.map((c) => ({
    id: demoId("resume", c.n),
    candidate_id: demoId("candidate", c.n),
    channel: c.channel,
    uploaded_by: c.channel === "upload" ? user(c.by) : null,
    original_filename: `curriculo-ficticio-${String(c.n).padStart(2, "0")}.pdf`,
    file_size_bytes: 2000,
    file_sha256: (c.n.toString(16).padStart(2, "0") + "de").repeat(16),
    storage_key: demoResumeKey(c.n),
    received_at: at(c.daysAgo, 9),
  }));

  const field = (valor: string | null, confianca = "encontrado") => ({ valor, confianca: valor ? confianca : "nao_identificado" });
  const analyses: Record<string, unknown>[] = withCv.map((c) => {
    const cv = c.cv!;
    const months = cv.experiences.reduce((total, e) => {
      const [y1, m1] = e.inicio.split("-").map(Number);
      const end = e.fim ? e.fim.split("-").map(Number) : [ctx.now.getUTCFullYear(), ctx.now.getUTCMonth() + 1];
      return total + Math.max(0, (end[0] - y1) * 12 + (end[1] - m1));
    }, 0);
    return {
      id: demoId("analysis", c.n),
      analysis_type: "extracao",
      resume_id: demoId("resume", c.n),
      application_id: null,
      unit_id: null,
      model: "demonstracao/pre-gerado",
      prompt_version: "extracao-v1",
      criteria_version: null,
      weights: null,
      score: null,
      created_at: at(c.daysAgo, 9),
      result: {
        dados: {
          nome: field(c.name), email: field(null), telefone: field(c.phone), regiao_declarada: field(c.regionDeclared),
          cargo_pretendido: field(c.position), disponibilidade: field(cv.availability),
          escolaridade: { nivel: cv.level, descricao: cv.education, confianca: "encontrado" },
          formacoes: [],
          cursos: cv.courses.map((course) => ({ nome: course.nome, instituicao: null, carga_horaria_horas: course.horas, ano: course.ano, confianca: "encontrado" })),
          certificacoes: [],
          experiencias: cv.experiences.map((e) => ({ ...e, atual: e.fim === null, confianca: "encontrado" })),
          competencias: cv.skills.map((valor) => ({ valor, confianca: "encontrado" })),
          informacoes_ausentes: cv.missing,
          resumo: cv.summary,
        },
        calculado: { tempo_experiencia_meses: months },
        leitura: { metodo: "texto_pdf" },
      },
    };
  });

  const jobs: Record<string, unknown>[] = [];
  const applications: Record<string, unknown>[] = [];
  const history: Record<string, unknown>[] = [];
  const interviews: Record<string, unknown>[] = [];
  const notes: Record<string, unknown>[] = [];
  let appN = 0;

  for (const [jobIndex, job] of demoJobs.entries()) {
    const jobId = demoId("job", jobIndex + 1);
    const unitId = unit(job.unit);
    jobs.push({
      id: jobId, unit_id: unitId, created_by: user(job.by), status: job.status, position_id: ctx.positions[job.position] ?? null,
      title: `${job.title} (Fictício)`, description: job.description, required_requirements: job.required,
      desired_requirements: job.desired, competencies: job.competencies, education_level: job.education, experience: job.experience,
      opened_at: job.status === "rascunho" ? null : at(job.daysAgo, 8), closed_at: job.closed ? at(job.closed.daysAgo, 17) : null,
      close_reason: job.closed?.reason ?? null, created_at: at(job.daysAgo, 8),
    });

    for (const app of job.applications) {
      appN++;
      const appId = demoId("application", appN);
      const candidate = demoCandidates.find((c) => c.n === app.candidate)!;
      const moves = app.moves ?? [];
      const current = moves.length ? stage(moves[moves.length - 1].to) : stage("Triagem");
      applications.push({ id: appId, job_id: jobId, candidate_id: demoId("candidate", app.candidate), unit_id: unitId, stage_id: current, created_by: user(app.by), created_at: at(app.daysAgo, 11) });

      history.push({ application_id: appId, unit_id: unitId, from_stage_id: null, to_stage_id: stage("Triagem"), changed_by: user(app.by), changed_at: at(app.daysAgo, 11), reason: null });
      let from = stage("Triagem");
      for (const move of moves) {
        const to = stage(move.to);
        history.push({ application_id: appId, unit_id: unitId, from_stage_id: from, to_stage_id: to, changed_by: user(move.by), changed_at: at(move.daysAgo, 15), reason: move.reason ?? null });
        from = to;
      }

      if (app.match) {
        const { score, result } = scoreMatch(job, candidate, app.match);
        analyses.push({
          id: demoId("analysis", 100 + appN), analysis_type: "compatibilidade", resume_id: null, application_id: appId, unit_id: unitId,
          model: "demonstracao/pre-gerado", prompt_version: "compatibilidade-v1", criteria_version: "v1", weights: WEIGHTS_V1,
          score, result, created_at: at(app.daysAgo, 12),
        });
      }

      if (app.interview) {
        const i = app.interview;
        interviews.push({
          application_id: appId, unit_id: unitId, status: i.status,
          scheduled_at: at(i.daysAgo, 14), conducted_at: i.status === "realizada" ? at(i.daysAgo, 14) : null,
          interviewer_id: user(i.interviewer), summary: i.summary ?? null, created_by: user(i.by),
          created_at: at(Math.max(i.daysAgo, 0) + 2, 16),
        });
      }
      if (app.evaluation) {
        const e = app.evaluation;
        notes.push({ candidate_id: demoId("candidate", app.candidate), unit_id: unitId, application_id: appId, kind: "avaliacao", body: e.body, rating: e.rating, author_id: user(e.by), created_at: at(e.daysAgo, 17) });
      }
    }
  }

  for (const c of demoCandidates) {
    if (!c.note) continue;
    const code = personaUnit(c.note.by);
    if (!code) continue;
    notes.push({ candidate_id: demoId("candidate", c.n), unit_id: unit(code), application_id: null, kind: "observacao", body: c.note.body, rating: null, author_id: user(c.note.by), created_at: at(c.daysAgo - 1, 16) });
  }

  return {
    units: Object.entries(demoUnitNames).map(([code, name]) => ({ code, name })),
    unit_regions: unitRegions,
    profiles,
    unit_stages: [{ id: unitStageId, unit_id: unit(DEMO_UNIT_STAGE.unit), name: DEMO_UNIT_STAGE.name, position: DEMO_UNIT_STAGE.position }],
    candidates,
    candidate_units: candidateUnits,
    resumes,
    jobs,
    applications,
    history,
    interviews,
    notes,
    analyses,
  };
}

/* ---------------------------------------------------------------------------
 * PDF fictício (mesmo formato do scripts/dados-ficticios.mjs)
 * ------------------------------------------------------------------------- */

export function demoResumeLines(c: DemoCandidate): string[] {
  const cv = c.cv!;
  return [
    "CURRICULO FICTICIO - DEMONSTRACAO DO SUPERRH INTELLIGENCE",
    "",
    c.name,
    `${c.phone} | Regiao: ${c.regionDeclared}`,
    `Objetivo: ${c.position}`,
    "",
    "ESCOLARIDADE",
    cv.education,
    "",
    "EXPERIENCIA PROFISSIONAL",
    ...cv.experiences.flatMap((e) => [`${e.empresa} - ${e.cargo} - ${e.inicio} a ${e.fim ?? "atual"}`, ...e.atividades.map((a) => `  ${a}`)]),
    "",
    "CURSOS",
    ...(cv.courses.length ? cv.courses.map((course) => `${course.nome} - ${course.horas}h - ${course.ano}`) : ["Nenhum informado"]),
    "",
    `COMPETENCIAS: ${cv.skills.join(", ")}`,
    `DISPONIBILIDADE: ${cv.availability}`,
    "",
    "Pessoa e dados inventados para a demonstracao.",
  ];
}

export function fakeResumePdf(lines: string[]): Uint8Array {
  const escape = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[()\\]/g, "");
  const content = ["BT", "/F1 11 Tf", "50 790 Td", "15 TL", ...lines.map((line) => `(${escape(line)}) Tj T*`), "ET"].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf); // só ASCII depois do escape
}
