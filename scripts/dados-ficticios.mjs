#!/usr/bin/env node
/**
 * Dados FICTÍCIOS de demonstração para o projeto superrh-dev (Fases 4 a 6, D-36).
 *
 * Cria uma equipe fictícia nas seis unidades (responsável + RH), um admin geral
 * de demonstração e um acesso desativado; e, desde a Fase 5, candidatos fictícios
 * com currículos em PDF gerados aqui, observações e um caso de possível duplicata;
 * e, desde a Fase 6, vagas fictícias em várias situações, com candidaturas.
 * Serve para as telas não ficarem vazias e para os testes de interface.
 * Nunca usar em produção.
 *
 * Todos os e-mails usam o domínio reservado example.com e o prefixo
 * "superrh.demo.ficticio."; todos os nomes terminam em "(Fictício)".
 *
 * Regiões: se nenhuma região estiver ligada a uma unidade, liga as regiões das
 * próprias unidades (Samambaia → 01, 02, 03; Ceilândia e Sol Nascente → 04, 05;
 * Recanto das Emas e Riacho Fundo II → 06). É configuração, não dado fictício:
 * o admin geral ajusta em /painel/regioes e o --limpar não desfaz.
 *
 * Uso:
 *   node scripts/dados-ficticios.mjs --criar    apaga os anteriores e cria de novo;
 *                                               grava as senhas em .env.demo.local (fora do Git)
 *   node scripts/dados-ficticios.mjs --limpar   apaga todos os usuários de demonstração
 *
 * A auditoria é imutável: criações e exclusões ficam registradas no superrh-dev.
 */
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");

function loadEnv(file) {
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readFileSync(file, "utf8")
      .split("\n")
      .filter((line) => /^[A-Z_][A-Z0-9_]*=/.test(line))
      .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1).trim()]),
  );
}

const env = { ...loadEnv(".env.local"), ...process.env };
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = env.SUPABASE_SECRET_KEY;
if (!url || !secretKey?.startsWith("sb_secret_")) {
  console.error("Configure NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY em .env.local.");
  process.exit(2);
}

// Proteção extra: só roda no projeto de desenvolvimento.
const DEV_REF = "omlahripqjjqsufmzfcy";
if (!url.includes(DEV_REF)) {
  console.error(`Recusado: este script só roda no superrh-dev (${DEV_REF}).`);
  process.exit(2);
}

const admin = createClient(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const PREFIX = "superrh.demo.ficticio";
const ENV_FILE = ".env.demo.local";

/** Equipe fictícia. `key` vira o nome da variável com e-mail e senha em .env.demo.local. */
const people = [
  { key: "GERAL", name: "Helena Prado (Fictício)", role: "admin_geral", unit: null },
  { key: "RESP_01", name: "Marcos Azevedo (Fictício)", role: "admin_unidade", unit: "01" },
  { key: "RH_01A", name: "Juliana Castro (Fictício)", role: "rh", unit: "01" },
  { key: "RH_01B", name: "Rafael Nunes (Fictício)", role: "rh", unit: "01" },
  { key: "RESP_02", name: "Patrícia Lopes (Fictício)", role: "admin_unidade", unit: "02" },
  { key: "RH_02A", name: "Diego Martins (Fictício)", role: "rh", unit: "02" },
  { key: "RH_02X", name: "Carla Mendonça (Fictício)", role: "rh", unit: "02", inactive: true },
  { key: "RESP_03", name: "Bruno Teixeira (Fictício)", role: "admin_unidade", unit: "03" },
  { key: "RH_03A", name: "Aline Ferreira (Fictício)", role: "rh", unit: "03" },
  { key: "RESP_04", name: "Sandra Oliveira (Fictício)", role: "admin_unidade", unit: "04" },
  { key: "RH_04A", name: "Thiago Ramos (Fictício)", role: "rh", unit: "04" },
  { key: "RH_04B", name: "Conceição Alves (Fictício)", role: "rh", unit: "04" },
  { key: "RH_05A", name: "Fernanda Rocha (Fictício)", role: "rh", unit: "05" },
  { key: "RESP_06", name: "Gustavo Pires (Fictício)", role: "admin_unidade", unit: "06" },
  { key: "RH_06A", name: "Larissa Souza (Fictício)", role: "rh", unit: "06" },
];

const emailFor = (person) => `${PREFIX}.${person.key.toLowerCase().replace("_", ".")}@example.com`;
const newPassword = () => `Ficticio${randomBytes(9).toString("base64url")}9a`;

const CANDIDATE_PREFIX = `${PREFIX}.candidato.`;

/** Apaga candidatos fictícios (e, em cascata, currículos, liberações e observações) e os arquivos deles. */
async function cleanupCandidates() {
  const { data: candidates, error } = await admin
    .from("candidates")
    .select("id")
    .like("email", `${CANDIDATE_PREFIX}%@example.com`);
  if (error) throw error;
  for (const candidate of candidates) {
    const { data: files } = await admin.storage.from("curriculos").list(candidate.id);
    if (files?.length) {
      const { error: removeError } = await admin.storage
        .from("curriculos")
        .remove(files.map((file) => `${candidate.id}/${file.name}`));
      if (removeError) throw removeError;
    }
  }
  if (candidates.length) {
    const { error: deleteError } = await admin.from("candidates").delete().in("id", candidates.map((c) => c.id));
    if (deleteError) throw deleteError;
  }
  return candidates.length;
}

/** Apaga as vagas fictícias (título termina em "(Fictício)") e as candidaturas delas. */
async function cleanupJobs() {
  const { data: jobs, error } = await admin.from("jobs").select("id").like("title", "%(Fictício)");
  if (error) throw error;
  if (!jobs.length) return 0;
  const ids = jobs.map((job) => job.id);
  const { error: applicationsError } = await admin.from("job_applications").delete().in("job_id", ids);
  if (applicationsError) throw applicationsError;
  const { error: jobsError } = await admin.from("jobs").delete().in("id", ids);
  if (jobsError) throw jobsError;
  return jobs.length;
}

async function cleanup() {
  await cleanupJobs();
  await cleanupCandidates();
  const ours = [];
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    ours.push(...data.users.filter((user) => user.email?.startsWith(`${PREFIX}.`) && user.email.endsWith("@example.com")));
    if (data.users.length < 200) break;
  }
  for (const user of ours) {
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
  }
  if (existsSync(ENV_FILE)) rmSync(ENV_FILE);
  return ours.length;
}

if (process.argv.includes("--limpar")) {
  console.log(`Vagas de demonstração apagadas: ${await cleanupJobs()}`);
  const removedCandidates = await cleanupCandidates();
  console.log(`Candidatos de demonstração apagados: ${removedCandidates}`);
  console.log(`Usuários de demonstração apagados: ${await cleanup()}`);
  process.exit(0);
}

if (!process.argv.includes("--criar")) {
  console.error("Use --criar ou --limpar.");
  process.exit(2);
}

await cleanup();

const { data: units, error: unitsError } = await admin.from("units").select("id, code");
if (unitsError) throw unitsError;
const unitId = Object.fromEntries(units.map((unit) => [unit.code, unit.id]));

const lines = [
  "# Usuários FICTÍCIOS de demonstração do superrh-dev. Apagar com:",
  "#   node scripts/dados-ficticios.mjs --limpar",
];

try {
  for (const person of people) {
    const email = emailFor(person);
    const password = newPassword();
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;

    const { error: profileError } = await admin.from("profiles").insert({
      id: data.user.id,
      email,
      full_name: person.name,
      role: person.role,
      unit_id: person.unit ? unitId[person.unit] : null,
      active: !person.inactive,
    });
    if (profileError) throw profileError;

    if (person.inactive) {
      const { error: banError } = await admin.auth.admin.updateUserById(data.user.id, { ban_duration: "876000h" });
      if (banError) throw banError;
    }

    lines.push(`DEMO_${person.key}_EMAIL=${email}`, `DEMO_${person.key}_SENHA=${password}`);
  }
} catch (error) {
  console.error("Falha ao criar os dados fictícios; desfazendo.", error?.message ?? error);
  await cleanup();
  process.exit(1);
}

writeFileSync(ENV_FILE, `${lines.join("\n")}\n`);
console.log(`Usuários de demonstração criados: ${people.length} (credenciais em ${ENV_FILE}).`);

/* ---------------------------------------------------------------------------
 * Fase 5: regiões ligadas às unidades e candidatos fictícios
 * ------------------------------------------------------------------------- */

const suggestedLinks = {
  Samambaia: ["01", "02", "03"],
  Ceilândia: ["04", "05"],
  "Sol Nascente/Pôr do Sol": ["04", "05"],
  "Recanto das Emas": ["06"],
  "Riacho Fundo II": ["06"],
};

const { count: linkCount, error: linkCountError } = await admin
  .from("unit_regions")
  .select("region_id", { count: "exact", head: true });
if (linkCountError) throw linkCountError;
if (!linkCount) {
  const { data: regions, error: regionsError } = await admin
    .from("regions")
    .select("id, name")
    .in("name", Object.keys(suggestedLinks));
  if (regionsError) throw regionsError;
  const rows = regions.flatMap((region) =>
    suggestedLinks[region.name].map((code) => ({ region_id: region.id, unit_id: unitId[code] })),
  );
  const { error: insertLinksError } = await admin.from("unit_regions").insert(rows);
  if (insertLinksError) throw insertLinksError;
  console.log(`Regiões ligadas às unidades: ${rows.length} ligações (ajuste em /painel/regioes).`);
} else {
  console.log("Regiões já ligadas a unidades: mantidas como estão.");
}

const { data: profiles, error: profilesError } = await admin
  .from("profiles")
  .select("id, email")
  .like("email", `${PREFIX}.%@example.com`);
if (profilesError) throw profilesError;
const profileId = Object.fromEntries(
  people.map((person) => [person.key, profiles.find((profile) => profile.email === emailFor(person))?.id]),
);

/** Candidatos fictícios. `by` é quem cadastrou; `cv` gera um PDF fictício; `notes` são observações da unidade. */
const candidates = [
  { name: "Ana Beatriz Moura (Fictício)", phone: "(61) 90000-0101", region: "Samambaia Sul", position: "Operadora de caixa", by: "RH_01A", cv: true,
    notes: [{ by: "RH_01A", body: "Disponível para o turno da tarde. Já trabalhou em mercado de bairro." }] },
  { name: "Carlos Eduardo Lima (Fictício)", phone: "(61) 90000-0102", region: "QR 403 Samambaia Norte", position: "Repositor", by: "GERAL", cv: true },
  { name: "Daniela Freitas (Fictício)", phone: "(61) 90000-0103", region: "Ceilandia", position: "Açougueira", by: "RH_04A", cv: true,
    notes: [{ by: "RH_04A", body: "Experiência de 3 anos em açougue. Prefere a unidade Ceilândia Sul." }] },
  { name: "Eduardo Santos (Fictício)", phone: "(61) 90000-0104", region: "Recanto das Emas - DF", position: "Padeiro", by: "RH_06A", cv: true },
  { name: "Gabriela Rocha (Fictício)", phone: "(61) 90000-0105", region: "Riacho Fundo 2", position: "Atendente de padaria", by: "GERAL" },
  { name: "Henrique Alves (Fictício)", phone: "(61) 90000-0106", region: "Sol Nascente", position: "Repositor", by: "RH_05A", cv: true },
  { name: "Isabela Cardoso (Fictício)", phone: "(61) 90000-0107", region: "Taguatinga", position: "Fiscal de loja", by: "GERAL" },
  { name: "João Pedro Barros (Fictício)", phone: "(61) 90000-0108", region: "Brasília", position: "Operador de caixa", by: "GERAL" },
  { name: "Karina Duarte (Fictício)", phone: "(61) 90000-0109", region: "Valparaíso de Goiás", position: "Auxiliar de limpeza", by: "RH_02A" },
  { name: "Lucas Martins (Fictício)", phone: "(61) 90000-0110", region: "", position: "Estoquista", by: "RH_03A" },
  { name: "Mariana Teles (Fictício)", phone: "(61) 90000-0111", region: "Ceilândia Norte", position: "Operadora de caixa", by: "GERAL", cv: true },
  { name: "Nicolas Pereira (Fictício)", phone: "(61) 90000-0112", region: "Recanto", position: "Açougueiro", by: "GERAL" },
  // Mesmo telefone da Ana Beatriz: vira alerta de possível duplicata para o admin geral.
  { name: "Ana B. Moura (Fictício)", phone: "61 90000 0101", region: "Samambaia", position: "Caixa", by: "RH_02A", emailSuffix: "outro" },
];

/**
 * Conteúdo dos currículos fictícios (Fase 7): perfis variados para a IA ter o que
 * analisar e para as comparações com as vagas fictícias darem resultados diferentes
 * (aderente, escolaridade abaixo do pedido, sem a experiência obrigatória).
 */
const resumeDetails = {
  1: { education: "Ensino medio completo (2018)", availability: "Fins de semana e feriados; turno da tarde",
       experience: ["Mercado Bom Preco (ficticio) - Operadora de caixa - 03/2021 a atual",
         "  Atendimento, abertura e fechamento de caixa, troco, cartao e PIX",
         "Lanchonete Sabor (ficticia) - Atendente - 02/2019 a 02/2021"],
       courses: ["Atendimento ao cliente - 20h - 2020", "Operacao de PDV - 16h - 2021"],
       skills: "comunicacao, agilidade, trabalho em equipe, pontualidade" },
  2: { education: "Ensino fundamental completo", availability: "Turno da noite",
       experience: ["Atacadao Exemplo (ficticio) - Repositor - 06/2020 a 08/2024",
         "  Reposicao de gondolas, conferencia de validade e organizacao do estoque"],
       courses: [], skills: "organizacao, forca fisica, atencao a validade" },
  3: { education: "Ensino medio completo (2015)", availability: "Segunda a sabado",
       experience: ["Acougue Boi Bom (ficticio) - Acougueira - 01/2022 a atual",
         "  Cortes bovinos e suinos, porcionamento, atendimento no balcao",
         "Supermercado Vizinho (ficticio) - Auxiliar de acougue - 03/2019 a 12/2021"],
       courses: ["Manipulacao de alimentos - 8h - 2022", "Boas praticas em acougue - 12h - 2023"],
       skills: "higiene, atendimento, uso de faca e serra, organizacao" },
  4: { education: "Ensino medio incompleto", availability: "Madrugada",
       experience: ["Padaria Pao Quente (ficticia) - Padeiro - 04/2018 a atual",
         "  Producao de paes frances e doces, controle de fornos e fermentacao"],
       courses: ["Panificacao basica - 40h - 2017"], skills: "pontualidade, producao em escala, higiene" },
  6: { education: "Ensino medio completo (2020)", availability: "Qualquer turno",
       experience: ["Mercado Ponto Certo (ficticio) - Repositor - 01/2023 a atual",
         "  Reposicao, precificacao e organizacao de corredores"],
       courses: ["Atendimento ao cliente - 20h - 2023"], skills: "organizacao, trabalho em equipe" },
  11: { education: "Ensino superior incompleto - Administracao (cursando)", availability: "Manha e tarde",
        experience: ["Supermercado Economia (ficticio) - Operadora de caixa - 05/2020 a 10/2025",
          "  Atendimento, sangria de caixa, conferencia de cupons",
          "Loja Moda Facil (ficticia) - Vendedora - 01/2018 a 04/2020"],
        courses: ["Excel basico - 20h - 2021", "Atendimento ao cliente - 20h - 2019"],
        skills: "comunicacao, lideranca, resolucao de problemas" },
};

/** PDF mínimo e válido com o texto do currículo fictício. */
function fakeResumePdf(lines) {
  const escape = (text) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[()\\]/g, "");
  const content = ["BT", "/F1 12 Tf", "50 780 Td", "16 TL", ...lines.map((line) => `(${escape(line)}) Tj T*`), "ET"].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = Buffer.byteLength(pdf);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

const { createHash, randomUUID } = await import("node:crypto");
let created = 0;
try {
  for (const [index, item] of candidates.entries()) {
    const author = people.find((person) => person.key === item.by);
    const email = `${CANDIDATE_PREFIX}${String(index + 1).padStart(2, "0")}${item.emailSuffix ? `.${item.emailSuffix}` : ""}@example.com`;
    const { data: classified, error: classifyError } = await admin.rpc("classify_region", { declared: item.region }).single();
    if (classifyError) throw classifyError;
    const { count: samePhone } = await admin
      .from("candidates")
      .select("id", { count: "exact", head: true })
      .eq("phone_key", item.phone.replace(/\D/g, "").slice(-8));

    const { data: candidate, error: candidateError } = await admin
      .from("candidates")
      .insert({
        full_name: item.name,
        email,
        phone: item.phone,
        region_declared: item.region || null,
        region_id: classified.region_id,
        region_status: classified.status,
        desired_position: item.position,
        registered_channel: "upload",
        registered_by: profileId[item.by],
        registered_unit_id: author.unit ? unitId[author.unit] : null,
        duplicate_suspect: Boolean(samePhone),
      })
      .select("id")
      .single();
    if (candidateError) throw candidateError;

    if (author.unit) {
      const { error: availabilityError } = await admin
        .from("candidate_units")
        .upsert(
          { candidate_id: candidate.id, unit_id: unitId[author.unit], source: "manual", made_available_by: profileId[item.by] },
          { onConflict: "candidate_id,unit_id", ignoreDuplicates: true },
        );
      if (availabilityError) throw availabilityError;
    }

    if (item.cv) {
      const details = resumeDetails[index + 1] ?? { education: "nao informada", availability: "nao informada", experience: [], courses: [], skills: "" };
      const pdf = fakeResumePdf([
        "CURRICULO FICTICIO - DADOS DE DEMONSTRACAO",
        "",
        item.name,
        `${email} | ${item.phone}`,
        `Regiao: ${item.region || "nao informada"}`,
        `Objetivo: ${item.position}`,
        "",
        "ESCOLARIDADE",
        details.education,
        "",
        "EXPERIENCIA PROFISSIONAL",
        ...details.experience,
        "",
        "CURSOS",
        ...(details.courses.length ? details.courses : ["Nenhum informado"]),
        "",
        `COMPETENCIAS: ${details.skills}`,
        `DISPONIBILIDADE: ${details.availability}`,
        "",
        "Dados inventados para testes do SuperRH Intelligence.",
      ]);
      const key = `${candidate.id}/${randomUUID()}.pdf`;
      const { error: uploadError } = await admin.storage
        .from("curriculos")
        .upload(key, pdf, { contentType: "application/pdf", upsert: false });
      if (uploadError) throw uploadError;
      const { error: resumeError } = await admin.from("resumes").insert({
        candidate_id: candidate.id,
        channel: "upload",
        source_reference: "dados fictícios",
        uploaded_by: profileId[item.by],
        original_filename: `curriculo-ficticio-${index + 1}.pdf`,
        mime_type: "application/pdf",
        file_size_bytes: pdf.length,
        file_sha256: createHash("sha256").update(pdf).digest("hex"),
        storage_provider: "supabase_storage",
        storage_key: key,
        stored_at: new Date().toISOString(),
        processing_status: "armazenado",
        is_current: true,
      });
      if (resumeError) throw resumeError;
    }

    for (const note of item.notes ?? []) {
      const noteAuthor = people.find((person) => person.key === note.by);
      const { error: noteError } = await admin.from("candidate_notes").insert({
        candidate_id: candidate.id,
        unit_id: unitId[noteAuthor.unit],
        kind: "observacao",
        body: note.body,
        author_id: profileId[note.by],
      });
      if (noteError) throw noteError;
    }
    created++;
  }
} catch (error) {
  console.error("Falha ao criar os candidatos fictícios; desfazendo.", error?.message ?? error);
  await cleanupCandidates();
  process.exit(1);
}
console.log(`Candidatos de demonstração criados: ${created}.`);


/* ---------------------------------------------------------------------------
 * Fase 6: vagas fictícias e candidaturas
 * ------------------------------------------------------------------------- */

const { data: positions, error: positionsError } = await admin.from("job_positions").select("id, name");
if (positionsError) throw positionsError;
const positionId = Object.fromEntries(positions.map((position) => [position.name, position.id]));

const { data: demoCandidates, error: demoCandidatesError } = await admin
  .from("candidates")
  .select("id, email")
  .like("email", `${CANDIDATE_PREFIX}%@example.com`);
if (demoCandidatesError) throw demoCandidatesError;
const candidateNumber = (n) => demoCandidates.find((c) => c.email === `${CANDIDATE_PREFIX}${String(n).padStart(2, "0")}@example.com`)?.id;

/** status final: rascunho | aberta | pausada | encerrada. Candidatos entram enquanto a vaga está aberta. */
const jobs = [
  {
    unit: "01", by: "RESP_01", status: "aberta", position: "Operador(a) de caixa",
    title: "Operador(a) de caixa — turno da tarde (Fictício)",
    description: "Atendimento no caixa, conferência de troco e organização do check-out.",
    required: ["Ensino médio completo", "Disponibilidade aos fins de semana"],
    desired: ["Experiência com PDV"], competencies: ["Atendimento ao cliente", "Atenção a detalhes"],
    education: "medio_completo", experience: "6 meses em atendimento", candidates: [1, 2],
  },
  {
    unit: "01", by: "RH_01A", status: "rascunho", position: "Repositor(a)",
    title: "Repositor(a) noturno (Fictício)", description: "Reposição de gôndolas no período noturno.",
    required: ["Disponibilidade noturna"], desired: [], competencies: ["Organização"], education: null, experience: null, candidates: [],
  },
  {
    unit: "04", by: "RESP_04", status: "aberta", position: "Açougueiro(a)",
    title: "Açougueiro(a) (Fictício)", description: "Cortes, porcionamento e atendimento no balcão do açougue.",
    required: ["Experiência em açougue"], desired: ["Curso de manipulação de alimentos"], competencies: ["Higiene", "Atendimento"],
    education: "fundamental_completo", experience: "1 ano em açougue", candidates: [3, 11],
  },
  {
    unit: "06", by: "RESP_06", status: "pausada", position: "Padeiro(a)",
    title: "Padeiro(a) — madrugada (Fictício)", description: "Produção de pães e controle de fornos.",
    required: ["Experiência em panificação"], desired: [], competencies: ["Pontualidade"], education: null, experience: "1 ano", candidates: [4],
  },
  {
    unit: "02", by: "RESP_02", status: "encerrada", close: "preenchida", position: "Fiscal de loja",
    title: "Fiscal de loja (Fictício)", description: "Acompanhamento do salão de vendas e prevenção de perdas.",
    required: ["Ensino médio completo"], desired: [], competencies: ["Observação", "Comunicação"],
    education: "medio_completo", experience: null, candidates: [1],
  },
];

let createdJobs = 0;
try {
  for (const job of jobs) {
    const { data: inserted, error: jobError } = await admin
      .from("jobs")
      .insert({
        unit_id: unitId[job.unit],
        created_by: profileId[job.by],
        status: job.status === "rascunho" ? "rascunho" : "aberta",
        position_id: positionId[job.position],
        title: job.title,
        description: job.description,
        required_requirements: job.required,
        desired_requirements: job.desired,
        competencies: job.competencies,
        education_level: job.education,
        experience: job.experience,
      })
      .select("id")
      .single();
    if (jobError) throw jobError;

    for (const n of job.candidates) {
      const { error: applicationError } = await admin
        .from("job_applications")
        .insert({ job_id: inserted.id, candidate_id: candidateNumber(n), unit_id: unitId[job.unit], created_by: profileId[job.by] });
      if (applicationError) throw applicationError;
    }

    if (job.status === "pausada" || job.status === "encerrada") {
      const { error: statusError } = await admin
        .from("jobs")
        .update(job.status === "encerrada" ? { status: "encerrada", close_reason: job.close } : { status: "pausada" })
        .eq("id", inserted.id);
      if (statusError) throw statusError;
    }
    createdJobs++;
  }
} catch (error) {
  console.error("Falha ao criar as vagas fictícias; desfazendo.", error?.message ?? error);
  await cleanupJobs();
  process.exit(1);
}
console.log(`Vagas de demonstração criadas: ${createdJobs}.`);
