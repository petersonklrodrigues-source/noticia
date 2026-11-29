import { prisma } from "../db";

export type AgentDef = { id: string; name: string; role: string; icon: string; desc: string; cron: string };

export const AGENTS: AgentDef[] = [
  { id: "diretor", name: "Marina Duarte", role: "Diretor de Redação (Orquestrador)", icon: "🧭", desc: "Coordena ciclos, prioridades e filas dos demais agentes.", cron: "*/10 * * * *" },
  { id: "intl", name: "Rafael Quintas", role: "Repórter Internacional & Guerras", icon: "🌍", desc: "Varre RSS globais: guerras por continente, declarações presidenciais, sanções e taxações.", cron: "ciclo" },
  { id: "bolso", name: "Helena Prado", role: 'Repórter "Bolso do Brasileiro"', icon: "👛", desc: "Filtra notícias nacionais/globais multissetoriais com impacto no consumidor.", cron: "ciclo" },
  { id: "agro", name: "Otávio Ramos", role: "Analista de Commodities & Agro", icon: "🌾", desc: "Atualiza inflação de alimentos (IBGE/SIDRA) e feeds do agro.", cron: "ciclo (IBGE a cada 6h)" },
  { id: "clima", name: "Dra. Iara Nunes", role: "Meteorologista & Clima", icon: "⛅", desc: "Coleta Open-Meteo (27 capitais) e NOAA/CPC (El Niño/La Niña).", cron: "ciclo (30 min)" },
  { id: "fact", name: "Bruno Siqueira", role: "Checador de Fatos", icon: "🔎", desc: "Valida fontes confiáveis, remove duplicatas por hash e barra boatos/caça-cliques.", cron: "ciclo" },
  { id: "auditor", name: "Clara Meireles", role: "Auditor de Preços & Combustíveis", icon: "⚖️", desc: "Coleta câmbio e ANP; bloqueia valores zerados ou anomalias > 20%.", cron: "ciclo (câmbio) / 6h (ANP)" },
  { id: "plantao", name: "Davi Nascimento", role: "Engenheiro de Plantão (Health-Check)", icon: "🛠️", desc: "Testa todas as URLs/APIs, aciona fallbacks e registra latência.", cron: "*/5 * * * *" },
  { id: "editor", name: "Luíza Carvalho", role: "Tradutor de Impacto & Editor de Capa", icon: "📰", desc: 'Gera título próprio, resumo e o box "O que muda no seu bolso"; classifica na editoria.', cron: "ciclo" },
  { id: "audiencia", name: "Caio Bittencourt", role: "Diretor de Audiência & Capa (Trending)", icon: "📈", desc: "Calcula o Score de Impacto no Bolso (0–100) e promove as manchetes do Mosaico e Top 5.", cron: "ciclo" },
  { id: "boletim", name: "Beatriz Vasconcelos", role: "Editor de Boletim Diário (Briefing 30s)", icon: "⚡", desc: "Sintetiza câmbio, juros, preços e alerta global no Resumo Executivo do Dia.", cron: "ciclo" },
  { id: "seo", name: "Lucas Mendonça", role: "Guardião de SEO & Metadados Sociais", icon: "🔗", desc: "Gera slugs amigáveis, descrições OpenGraph e tags para compartilhamento e buscadores.", cron: "ciclo" },
  { id: "curador", name: "Camila Ferreira", role: "Curador Visual & Mídia Contextual", icon: "🖼️", desc: "Extrai og:image das matérias e aplica ilustrações temáticas inteligentes quando faltam fotos.", cron: "ciclo" },
  { id: "zelador", name: "Sérgio Alencar", role: "Zelador de Banco & Performance", icon: "🧹", desc: "Limpa notícias antigas/barradas, logs expirados e otimiza o SQLite automaticamente.", cron: "ciclo" },
  { id: "tech", name: "Thiago Moura", role: "Repórter de Tecnologia, IA & Segurança", icon: "🤖", desc: "Varre Tecnoblog, Olhar Digital, Canaltech, G1 Tech e MIT Tech Review (IA, golpes Pix e mercado).", cron: "ciclo" },
];

export async function ensureAgents() {
  for (const a of AGENTS) await prisma.agentState.upsert({ where: { id: a.id }, update: {}, create: { id: a.id } });
}

/** Executa um agente registrando status, duração e métricas. */
export async function runAgent(id: string, fn: () => Promise<{ message: string; metrics?: Record<string, any> }>): Promise<{ ok: boolean; message: string }> {
  const t0 = Date.now();
  await prisma.agentState.upsert({ where: { id }, update: { status: "working" }, create: { id, status: "working" } });
  try {
    const r = await fn();
    const ms = Date.now() - t0;
    const prev = await prisma.agentState.findUnique({ where: { id } });
    const merged = { ...(prev?.metrics ? JSON.parse(prev.metrics) : {}), ...(r.metrics ?? {}) };
    await prisma.agentState.update({ where: { id }, data: { status: "idle", lastRunAt: new Date(), lastDurationMs: ms, lastMessage: r.message, runs: { increment: 1 }, metrics: JSON.stringify(merged) } });
    await prisma.agentRun.create({ data: { agentId: id, durationMs: ms, ok: true, message: r.message } });
    return { ok: true, message: r.message };
  } catch (e: any) {
    const ms = Date.now() - t0;
    const msg = String(e?.message ?? e).slice(0, 300);
    await prisma.agentState.update({ where: { id }, data: { status: "error", lastRunAt: new Date(), lastDurationMs: ms, lastMessage: msg, runs: { increment: 1 }, errors: { increment: 1 } } });
    await prisma.agentRun.create({ data: { agentId: id, durationMs: ms, ok: false, message: msg } });
    return { ok: false, message: msg };
  }
}
