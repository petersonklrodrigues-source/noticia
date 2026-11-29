import { diretorAgent, intlAgent, bolsoAgent, agroAgent, climaAgent, factAgent, auditorAgent, plantaoAgent, editorAgent, audienciaAgent, boletimAgent, seoAgent, curadorAgent, zeladorAgent, techAgent } from "./agents";
import { ensureAgents, runAgent } from "./registry";

const g = globalThis as unknown as { __cycleRunning?: boolean };

export async function runCycle(force = false) {
  if (g.__cycleRunning) return { ok: false, message: "Ciclo já em execução" };
  g.__cycleRunning = true;
  try {
    await ensureAgents();
    return await runAgent("diretor", () => diretorAgent({ force }));
  } finally {
    g.__cycleRunning = false;
  }
}

export async function runSingle(id: string) {
  await ensureAgents();
  const map: Record<string, () => Promise<any>> = {
    diretor: () => runCycle(true), intl: intlAgent, bolso: bolsoAgent, agro: () => agroAgent(true), clima: () => climaAgent(true),
    fact: factAgent, auditor: () => auditorAgent(true), plantao: plantaoAgent, editor: editorAgent,
    audiencia: audienciaAgent, boletim: boletimAgent, seo: seoAgent, curador: curadorAgent, zelador: zeladorAgent, tech: techAgent,
  };
  if (!map[id]) return { ok: false, message: "Agente desconhecido" };
  if (id === "diretor") return runCycle(true);
  return runAgent(id, map[id]);
}
