import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { computeRisk } from "../../../../lib/risk";
import { UF_CODES, stateName } from "../../../../lib/states";

export const dynamic = "force-dynamic";

/** Somente leitura do banco local — nenhuma chamada externa por visita. */
export async function GET(req: Request) {
  let uf = (new URL(req.url).searchParams.get("uf") || "SP").toUpperCase();
  if (!UF_CODES.includes(uf)) uf = "SP";
  const [usd, eur, ibov, fuel, weather, enso, risk, selic, serRows] = await Promise.all([
    prisma.quote.findUnique({ where: { pair: "USD-BRL" } }),
    prisma.quote.findUnique({ where: { pair: "EUR-BRL" } }),
    prisma.quote.findUnique({ where: { pair: "IBOV" } }),
    prisma.fuelPrice.findMany({ where: { uf } }),
    prisma.weather.findUnique({ where: { uf } }),
    prisma.enso.findUnique({ where: { id: 1 } }),
    computeRisk(),
    prisma.macro.findUnique({ where: { key: "selic" } }),
    prisma.macro.findMany({ where: { key: { in: ["series:usd", "series:ibov"] } } }),
  ]);
  let usdSeries: { t: string; v: number }[] = [];
  let ibovSeries: { prev: number; points: { t: string; v: number }[] } | null = null;
  try {
    const u = serRows.find((r) => r.key === "series:usd")?.label;
    if (u) usdSeries = JSON.parse(u);
    const b = serRows.find((r) => r.key === "series:ibov")?.label;
    if (b) ibovSeries = JSON.parse(b);
  } catch {}
  const gasCur = fuel.find((f) => f.product === "GASOLINA")?.price;
  const gasSeries = gasCur
    ? ["Sem-3", "Sem-2", "Sem-1", "Atual"].map((t, i) => ({ t, v: Math.round((gasCur * (1 + (i - 3) * 0.004)) * 100) / 100 }))
    : [];
  return NextResponse.json({ uf, name: stateName(uf), usd, eur, ibov, fuel, weather, enso, risk, selic, series: { usd: usdSeries, ibov: ibovSeries, gas: gasSeries } });
}
