import { runCycle } from "../src/lib/agents/orchestrator";
import { prisma } from "../src/lib/db";

(async () => {
  console.log("Executando primeiro ciclo real dos agentes…");
  const r = await runCycle(true);
  console.log(r);
  const [pub, rej, q, f, w, h] = await Promise.all([
    prisma.article.count({ where: { status: "PUBLISHED" } }), prisma.article.count({ where: { status: "REJECTED" } }),
    prisma.quote.count(), prisma.fuelPrice.count(), prisma.weather.count(), prisma.apiHealth.findMany(),
  ]);
  console.log({ publicadas: pub, barradas: rej, cotacoes: q, combustiveis: f, capitais: w });
  for (const x of h) console.log(x.status.padEnd(6), String(x.latencyMs).padStart(5) + "ms", x.name, x.error ?? "");
  process.exit(0);
})();
