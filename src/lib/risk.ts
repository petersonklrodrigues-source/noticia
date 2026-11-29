import { prisma } from "./db";

export type Risk = { score: number; level: "Estável" | "Atenção" | "Alerta Vermelho"; color: string; parts: { label: string; points: number }[] };

/** Termômetro de risco: 100% matemático, sem IA. */
export async function computeRisk(): Promise<Risk> {
  const [usd, ipca, enso, gas, geo] = await Promise.all([
    prisma.quote.findUnique({ where: { pair: "USD-BRL" } }),
    prisma.macro.findUnique({ where: { key: "ipca_alimentacao" } }),
    prisma.enso.findUnique({ where: { id: 1 } }),
    prisma.fuelPrice.aggregate({ where: { product: "GASOLINA" }, _avg: { price: true } }),
    prisma.article.aggregate({ where: { status: "PUBLISHED", section: { in: ["GUERRA", "ECONOMIA"] }, publishedAt: { gte: new Date(Date.now() - 24 * 3600000) } }, _sum: { severity: true } }),
  ]);
  const cap = (v: number, m: number) => Math.max(0, Math.min(m, v));
  const parts = [
    { label: "Variação do dólar hoje", points: cap((usd?.pctChange ?? 0) * 8, 25) },
    { label: "Nível do dólar", points: cap(((usd?.bid ?? 5) - 5) * 10, 25) },
    { label: "Gasolina média", points: cap(((gas._avg.price ?? 5.5) - 5.5) * 10, 15) },
    { label: "Inflação de alimentos (IPCA mês)", points: cap((ipca?.value ?? 0) * 10, 15) },
    { label: "El Niño / La Niña", points: enso ? (Math.abs(enso.oni) >= 1.5 ? 10 : Math.abs(enso.oni) >= 1 ? 6 : Math.abs(enso.oni) >= 0.5 ? 3 : 0) : 0 },
    { label: "Tensão geopolítica (24h)", points: cap((geo._sum.severity ?? 0) * 1.5, 15) },
  ].map((p) => ({ ...p, points: Math.round(p.points * 10) / 10 }));
  const score = Math.min(100, Math.round(parts.reduce((a, p) => a + p.points, 0)));
  const level = score < 30 ? "Estável" : score < 55 ? "Atenção" : "Alerta Vermelho";
  return { score, level, color: level === "Estável" ? "#16a34a" : level === "Atenção" ? "#f59e0b" : "#dc2626", parts };
}
