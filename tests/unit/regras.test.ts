import { describe, expect, it } from "vitest";

import { unmetPasswordRules } from "@/lib/auth/password";
import { invitableRoles, isUserRole } from "@/lib/auth/roles";
import { activeHref, isUnitCode, navItemsFor } from "@/lib/navigation";
import { filterUsers, normalizeSearch, parseUserFilters } from "@/lib/panel/user-filters";

describe("regras de senha", () => {
  it("aceita senha com 10+ caracteres, minúscula, maiúscula e número", () => {
    expect(unmetPasswordRules("Rede2026ok")).toEqual([]);
  });

  it("lista cada regra que falta", () => {
    expect(unmetPasswordRules("abc")).toEqual(["Pelo menos 10 caracteres", "Uma letra maiúscula", "Um número"]);
    expect(unmetPasswordRules("SOMENTEMAIUSCULA1")).toEqual(["Uma letra minúscula"]);
  });
});

describe("papéis", () => {
  it("reconhece só os três papéis", () => {
    expect(isUserRole("rh")).toBe(true);
    expect(isUserRole("superadmin")).toBe(false);
    expect(isUserRole(undefined)).toBe(false);
  });

  it("responsável da unidade só convida RH; RH não convida ninguém", () => {
    expect(invitableRoles("admin_unidade")).toEqual(["rh"]);
    expect(invitableRoles("rh")).toEqual([]);
    expect(invitableRoles("admin_geral")).toContain("admin_unidade");
  });
});

describe("menu do painel", () => {
  it("admin geral vê visão geral, vagas, candidatos, recebimentos, indicadores, unidades, regiões e usuários", () => {
    expect(navItemsFor({ role: "admin_geral", unitCode: null }).map((item) => item.href)).toEqual([
      "/painel",
      "/painel/vagas",
      "/painel/candidatos",
      "/painel/recebimentos",
      "/painel/indicadores",
      "/painel/unidades",
      "/painel/regioes",
      "/painel/usuarios",
    ]);
  });

  it("responsável vê a própria unidade, vagas, candidatos, indicadores e a equipe; RH, o mesmo sem a equipe", () => {
    expect(navItemsFor({ role: "admin_unidade", unitCode: "04" }).map((item) => item.href)).toEqual([
      "/painel/unidades/04",
      "/painel/vagas",
      "/painel/candidatos",
      "/painel/indicadores",
      "/painel/usuarios",
    ]);
    expect(navItemsFor({ role: "rh", unitCode: "02" }).map((item) => item.href)).toEqual([
      "/painel/unidades/02",
      "/painel/vagas",
      "/painel/candidatos",
      "/painel/indicadores",
    ]);
  });

  it("sem perfil ativo, menu vazio", () => {
    expect(navItemsFor(null)).toEqual([]);
    expect(navItemsFor({ role: "rh", unitCode: null })).toEqual([]);
  });

  it("marca o item de prefixo mais longo; /painel só na própria página", () => {
    const items = navItemsFor({ role: "admin_geral", unitCode: null });
    expect(activeHref(items, "/painel")).toBe("/painel");
    expect(activeHref(items, "/painel/unidades/03")).toBe("/painel/unidades");
    expect(activeHref(items, "/painel/candidatos/novo")).toBe("/painel/candidatos");
    expect(activeHref(items, "/painel/usuariosx")).toBeNull();
    expect(activeHref(items, "/painel/sem-acesso")).toBeNull();
  });

  it("valida o código de unidade da URL", () => {
    expect(isUnitCode("01")).toBe(true);
    expect(isUnitCode("1")).toBe(false);
    expect(isUnitCode("01;drop")).toBe(false);
  });
});

describe("filtros de usuários", () => {
  const users = [
    { fullName: "Conceição Alves", email: "c@x.com", active: true, unitCode: "04" },
    { fullName: "Diego Martins", email: "d@x.com", active: false, unitCode: "02" },
    { fullName: "Helena Prado", email: "h@x.com", active: true, unitCode: null },
  ];

  it("descarta valores inválidos da URL", () => {
    expect(parseUserFilters({ unidade: "99x", situacao: "qualquer", busca: "  ana  " })).toEqual({
      unit: null,
      status: "todos",
      query: "ana",
    });
    expect(parseUserFilters({ unidade: ["03", "04"] }).unit).toBe("03");
  });

  it("busca sem acento e sem diferenciar maiúsculas", () => {
    expect(normalizeSearch("Conceição")).toBe("conceicao");
    expect(filterUsers(users, { unit: null, status: "todos", query: "CONCEICAO" })).toHaveLength(1);
  });

  it("filtra por unidade, administração geral e situação", () => {
    expect(filterUsers(users, { unit: "02", status: "todos", query: "" }).map((u) => u.fullName)).toEqual([
      "Diego Martins",
    ]);
    expect(filterUsers(users, { unit: "geral", status: "todos", query: "" }).map((u) => u.fullName)).toEqual([
      "Helena Prado",
    ]);
    expect(filterUsers(users, { unit: null, status: "desativados", query: "" })).toHaveLength(1);
    expect(filterUsers(users, { unit: null, status: "ativos", query: "" })).toHaveLength(2);
  });
});
