import "server-only";

import type { CurrentProfile } from "@/lib/auth/dal";
import { listUnits, type UnitRow } from "@/lib/panel/queries";

import { parsePeriod, periodStart, periods, type PeriodValue } from "./rules";

/**
 * Recorte dos indicadores a partir da URL: unidade e período.
 * Admin geral escolhe a unidade ("todas" = consolidado); responsável e RH
 * ficam sempre na própria unidade (o RLS também garante isso).
 */
export async function metricsScope(
  profile: CurrentProfile,
  params: Record<string, string | string[] | undefined>,
): Promise<{
  unit: UnitRow | null;
  units: UnitRow[];
  period: PeriodValue;
  periodLabel: string;
  since: string | null;
  label: string;
}> {
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
  const period = parsePeriod(first(params.periodo));
  const periodLabel = periods.find((item) => item.value === period)!.label;
  const since = periodStart(period);

  if (profile.role !== "admin_geral") {
    const unit = profile.unit ? { id: profile.unit.id, code: profile.unit.code, name: profile.unit.name, location: null, active: true } : null;
    return { unit, units: [], period, periodLabel, since, label: unit ? `Unidade ${unit.code} · ${unit.name}` : "Sem unidade" };
  }

  const { units } = await listUnits();
  const code = first(params.unidade);
  const unit = units.find((item) => item.code === code) ?? null;
  return { unit, units, period, periodLabel, since, label: unit ? `Unidade ${unit.code} · ${unit.name}` : "Todas as unidades (consolidado)" };
}
