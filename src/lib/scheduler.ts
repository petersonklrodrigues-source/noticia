import cron from "node-cron";
import { ensureAdmin } from "./auth";
import { runCycle } from "./agents/orchestrator";
import { auditorAgent, boletimAgent, climaAgent, plantaoAgent } from "./agents/agents";
import { runAgent, ensureAgents } from "./agents/registry";
import { prisma } from "./db";

const g = globalThis as unknown as { __cronStarted?: boolean };

export async function startScheduler() {
  if (g.__cronStarted) return;
  g.__cronStarted = true;
  await ensureAdmin();
  await ensureAgents();

  // Auto-seed em disco efêmero (Render Free): se não houver matérias publicadas, popula em segundo plano
  const count = await prisma.article.count({ where: { status: "PUBLISHED" } }).catch(() => 0);
  if (count === 0) {
    console.log("[ALERTA MUNDO] Banco vazio detectado — disparando ciclo inicial em segundo plano...");
    void runCycle(true).catch((e) => console.error("[auto-seed]", e));
  }

  // Ciclo completo de notícias (15 agentes) a cada 10 minutos
  cron.schedule("*/10 * * * *", () => {
    runCycle(false).catch((e) => console.error("[cron] ciclo", e));
  });

  // Cotações financeiras (Dólar, Ibovespa, Gasolina), Clima & Health-check a cada 5 minutos
  cron.schedule("*/5 * * * *", async () => {
    await runAgent("plantao", plantaoAgent).catch(() => {});
    await runAgent("auditor", () => auditorAgent(false)).catch(() => {});
    await runAgent("clima", () => climaAgent(false)).catch(() => {});
    await runAgent("boletim", boletimAgent).catch(() => {});
  });

  console.log("[ALERTA MUNDO] Motor tempo real ativo: notícias a cada 10 min, cotações/clima a cada 5 min.");
}
