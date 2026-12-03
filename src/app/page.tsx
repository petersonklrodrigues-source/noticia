import type { Metadata } from "next";
import { prisma } from "../lib/db";
import TopBar from "../components/TopBar";
import AutoRefresh from "../components/AutoRefresh";
import Portal from "../components/Portal";
import OfflineScreen from "../components/OfflineScreen";
import { isSiteOnline } from "../lib/site-switch";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ noticia?: string }> }): Promise<Metadata> {
  const { noticia } = await searchParams;
  if (noticia) {
    const a = await prisma.article.findFirst({ where: { OR: [{ slug: noticia }, ...(Number.isInteger(Number(noticia)) ? [{ id: Number(noticia) }] : [])] } });
    if (a) {
      const title = `${a.headline ?? a.title} — Alerta Mundo`;
      const description = a.seoDesc ?? a.summary ?? a.title;
      return { title, description, openGraph: { title, description, ...(a.image ? { images: [a.image] } : {}) } };
    }
  }
  return {
    title: "Alerta Mundo — O que o mundo muda no seu bolso",
    description: "Portal de inteligência jornalística: guerras, sanções, câmbio, combustíveis, alimentos e clima traduzidos em impacto no bolso do brasileiro.",
  };
}

export default async function Home() {
  if (!(await isSiteOnline())) return <OfflineScreen />;
  const since = new Date(Date.now() - 96 * 3600000);
  const [arts, ticker, fuel, weather, enso, macros, quotes, health] = await Promise.all([
    prisma.article.findMany({ where: { status: "PUBLISHED", publishedAt: { gte: since } }, orderBy: { publishedAt: "desc" }, take: 200 }),
    prisma.article.findMany({ where: { status: "PUBLISHED", OR: [{ urgent: true }, { severity: { gte: 2 } }], publishedAt: { gte: new Date(Date.now() - 24 * 3600000) } }, orderBy: { publishedAt: "desc" }, take: 12 }),
    prisma.fuelPrice.findMany(),
    prisma.weather.findMany(),
    prisma.enso.findUnique({ where: { id: 1 } }),
    prisma.macro.findMany({ where: { OR: [{ key: { startsWith: "ipca" } }, { key: { startsWith: "briefing:" } }, { key: { in: ["selic", "aneel:bandeira", "salario_minimo", "desocupacao", "inmet:alerts"] } }] }, orderBy: { key: "asc" } }),
    prisma.quote.findMany(),
    prisma.apiHealth.findFirst({ orderBy: { lastCheck: "desc" } }),
  ]);
  const tick = ticker.length ? ticker : arts.slice(0, 8);
  const foodRows = macros.filter((m) => m.key.startsWith("ipca:")).map((m) => ({ code: m.key.slice(5), monthly: m.value, year: macros.find((y) => y.key === `ipca12:${m.key.slice(5)}`)?.value ?? null, period: m.refDate }));
  const briefRows = macros.filter((m) => m.key.startsWith("briefing:"));
  const briefing = { bullets: briefRows.map((b) => b.label), updatedAt: briefRows[0]?.refDate ?? null };
  const selic = macros.find((m) => m.key === "selic")?.value ?? null;
  const ipcaGeral = macros.find((m) => m.key === "ipca_geral" || m.key === "ipca:7169")?.value ?? null;
  const bRow = macros.find((m) => m.key === "aneel:bandeira");
  const sRow = macros.find((m) => m.key === "salario_minimo");
  const dRow = macros.find((m) => m.key === "desocupacao");
  const iRow = macros.find((m) => m.key === "inmet:alerts");
  const bandeira = bRow ? { name: bRow.label, extra: bRow.value, ref: bRow.refDate } : null;
  const salario = sRow ? { value: sRow.value, ref: sRow.refDate } : null;
  const desocupacao = dRow ? { value: dRow.value, ref: dRow.refDate } : null;
  let inmetAlerts: { title: string; link: string; severity: string }[] = [];
  try { if (iRow?.label) inmetAlerts = JSON.parse(iRow.label); } catch {}
  const updatedHm = health ? health.lastCheck.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }) : null;

  return (
    <>
      <AutoRefresh />
      <div className="flex items-center overflow-hidden border-b border-zinc-800 bg-[#0A0A0A] text-xs text-white">
        <span className="shrink-0 bg-[#FF4500] px-3 py-1 font-mono text-[11px] font-bold tracking-wider text-white">PLANTÃO</span>
        <div className="flex-1 overflow-hidden">
          <div className="ticker-track py-1">
            {[0, 1].map((i) => (
              <span key={i} className="inline-flex">
                {inmetAlerts.slice(0, 3).map((al, idx) => (
                  <a key={`inmet-${i}-${idx}`} href={al.link} target="_blank" rel="noopener noreferrer nofollow" className="px-6 font-bold text-[#FF4500] hover:underline">INMET: {al.title}</a>
                ))}
                {tick.map((a) => <a key={`${i}-${a.id}`} href={a.link} target="_blank" rel="noopener noreferrer nofollow" className="px-6 hover:text-[#FF4500]">• {a.headline ?? a.title}</a>)}
                {tick.length === 0 && <span className="px-6">Aguardando primeiro ciclo da redação…</span>}
              </span>
            ))}
          </div>
        </div>
      </div>
      <TopBar updatedAt={updatedHm} />
      <Portal
        arts={arts.map((a) => ({ id: a.id, headline: a.headline, title: a.title, summary: a.summary, impact: a.impact, source: a.source, link: a.link, publishedAt: a.publishedAt.toISOString(), updatedAt: a.updatedAt ? a.updatedAt.toISOString() : null, section: a.section, sub: a.sub, effectTag: a.effectTag, continent: a.continent, image: a.image, severity: a.severity, urgent: a.urgent, pocketScore: a.pocketScore, slug: a.slug, seoTags: a.seoTags }))}
        fuel={fuel.map((f) => ({ uf: f.uf, product: f.product, price: f.price, week: f.week, isFallback: f.isFallback }))}
        wx={weather.map((w) => ({ uf: w.uf, city: w.city, temp: w.temp, feels: w.feels, humidity: w.humidity, wind: w.wind, precip: w.precip, tmax: w.tmax, tmin: w.tmin, code: w.code, rainProb: w.rainProb }))}
        food={foodRows}
        enso={enso ? { oni: enso.oni, season: enso.season, year: enso.year, phase: enso.phase, strength: enso.strength } : null}
        briefing={briefing}
        quotes={quotes.map((q) => ({ pair: q.pair, bid: q.bid, pctChange: q.pctChange, source: q.source }))}
        macro={{ selic, ipcaGeral, bandeira, salario, desocupacao }}
        inmetAlerts={inmetAlerts}
      />
      <footer className="mt-12 border-t border-zinc-800 bg-[#0A0A0A] text-zinc-400">
        <div className="mx-auto max-w-7xl space-y-2 px-4 py-8 text-xs">
          <p className="font-display text-base font-bold tracking-tight text-white">ALERTA <span className="text-[#FF4500]">MUNDO</span></p>
          <p><b className="text-zinc-200">Aviso:</b> conteúdo meramente informativo, sem recomendação de investimento, consumo ou qualquer decisão financeira. Títulos, resumos e o box “O que muda no seu bolso” são elaborados automaticamente por regras editoriais e podem conter imprecisões; consulte sempre a fonte original.</p>
          <p><b className="text-zinc-200">Créditos obrigatórios às fontes:</b> G1/Globo, Agência Brasil/EBC, CNN Brasil, BBC News Brasil, DW Brasil, InfoMoney, Canal Rural, Tecnoblog, Olhar Digital, Canaltech, MIT Tech Review Brasil · dados: AwesomeAPI, Banco Central do Brasil (SGS/PTAX), B3/Brapi/Yahoo, ANEEL, Open-Meteo, NOAA/CPC, INMET, ANP, IBGE/SIDRA.</p>
          <p className="font-mono text-[11px] text-zinc-500">Cache local ativo: zero APIs externas disparadas por visita.{health ? ` Último health-check: ${health.lastCheck.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}.` : ""}</p>
        </div>
      </footer>
    </>
  );
}
