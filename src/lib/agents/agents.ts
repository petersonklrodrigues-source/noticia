import { prisma } from "../db";
import { FEEDS, TRUSTED_DOMAINS, apiSources } from "../sources";
import { fetchText } from "../http";
import { ingestFeeds } from "../collectors/rss";
import { classifyEnso, fetchAneelBandeira, fetchAwesome, fetchDesocupacao, fetchDolarSgs, fetchIbovSeries, fetchInmetAlerts, fetchIpcaItems, fetchNoaaOni, fetchPtax, fetchSalarioMinimo, fetchSelic, fetchStocks, fetchUsdSeries, fetchWeather } from "../collectors/open-data";
import { fetchAnp, FALLBACK_NATIONAL } from "../collectors/anp";
import { STATES } from "../states";
import { classify, continentOf, effectOf, impactBox, isHardUrgent, isNoise, loadCtx, ownHeadline, ownSummary, severityOf, subOf } from "../editor";
import { FOOD_ITEMS } from "../food";
import { BAD_IMG_RE, norm, safeUrl } from "../sanitize";

type R = { message: string; metrics?: Record<string, any> };

// ---------- 2. Repórter Internacional ----------
export async function intlAgent(): Promise<R> {
  const r = await ingestFeeds(FEEDS.filter((f) => f.beat === "intl"));
  return { message: `${r.added} novas / ${r.seen} lidas${r.failed.length ? ` · falhas: ${r.failed.length}` : ""}`, metrics: { coletadas: r.added, falhasFeed: r.failed.length } };
}

// ---------- 3. Repórter Bolso ----------
export async function bolsoAgent(): Promise<R> {
  const r = await ingestFeeds(FEEDS.filter((f) => f.beat === "bolso"));
  return { message: `${r.added} novas / ${r.seen} lidas${r.failed.length ? ` · falhas: ${r.failed.length}` : ""}`, metrics: { coletadas: r.added, falhasFeed: r.failed.length } };
}

// ---------- 4. Analista Commodities & Agro ----------
export async function agroAgent(force = false): Promise<R> {
  const feed = await ingestFeeds(FEEDS.filter((f) => f.beat === "agro"));
  let ipcaMsg = "IPCA em cache";
  const cur = await prisma.macro.findUnique({ where: { key: "ipca_alimentacao" } });
  if (force || !cur || Date.now() - cur.updatedAt.getTime() > 6 * 3600000) {
    const g = await fetchIpcaItems(FOOD_ITEMS.map((i) => i.code));
    if (g) {
      const legacy: Record<string, string> = { "7169": "ipca_geral", "7170": "ipca_alimentacao", "7171": "ipca_alim_domicilio" };
      const put = (key: string, label: string, value: number, unit: string, refDate: string) =>
        prisma.macro.upsert({ where: { key }, update: { value, label, refDate, updatedAt: new Date() }, create: { key, label, value, unit, refDate, source: "IBGE/SIDRA 7060", updatedAt: new Date() } });
      for (const x of g) {
        const label = FOOD_ITEMS.find((i) => i.code === x.code)?.label ?? x.code;
        await put(`ipca:${x.code}`, label, x.monthly, "% mês", x.period);
        if (x.year != null) await put(`ipca12:${x.code}`, label, x.year, "% 12 meses", x.period);
        if (legacy[x.code]) await put(legacy[x.code], label, x.monthly, "% mês", x.period);
      }
      ipcaMsg = `IPCA: ${g.length} subitens (${g[0].period}) — carnes ${g.find((x) => x.code === "7283")?.monthly ?? "—"}%`;
    } else ipcaMsg = "IBGE indisponível — mantido último valor";
  }
  return { message: `${feed.added} notícias agro · ${ipcaMsg}`, metrics: { agroColetadas: feed.added } };
}

// ---------- 5. Meteorologista ----------
export async function climaAgent(force = false): Promise<R> {
  const last = await prisma.weather.findFirst({ orderBy: { updatedAt: "desc" } });
  const msgs: string[] = [];
  if (force || !last || Date.now() - last.updatedAt.getTime() > 30 * 60000) {
    const w = await fetchWeather(STATES);
    if (w && w.length === STATES.length) {
      for (let i = 0; i < STATES.length; i++) {
        const s = STATES[i], d = { city: s.city, ...w[i], updatedAt: new Date() };
        await prisma.weather.upsert({ where: { uf: s.uf }, update: d, create: { uf: s.uf, ...d } });
      }
      msgs.push(`${w.length} capitais atualizadas`);
    } else msgs.push("Open-Meteo indisponível — cache mantido");
  } else msgs.push("clima em cache");
  const enso = await prisma.enso.findUnique({ where: { id: 1 } });
  if (force || !enso || Date.now() - enso.updatedAt.getTime() > 12 * 3600000) {
    const o = await fetchNoaaOni();
    if (o) {
      const c = classifyEnso(o.oni);
      const d = { oni: o.oni, season: o.season, year: o.year, phase: c.phase, strength: c.strength, updatedAt: new Date() };
      await prisma.enso.upsert({ where: { id: 1 }, update: d, create: { id: 1, ...d } });
      msgs.push(`ONI ${o.oni} (${o.season} ${o.year}) → ${c.phase}`);
    } else msgs.push("NOAA indisponível — cache mantido");
  }
  // Alertas severos INMET
  const alerts = await fetchInmetAlerts();
  await prisma.macro.upsert({
    where: { key: "inmet:alerts" },
    update: { label: JSON.stringify(alerts), value: alerts.length, refDate: new Date().toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }), updatedAt: new Date() },
    create: { key: "inmet:alerts", label: JSON.stringify(alerts), value: alerts.length, unit: "alertas", refDate: "hoje", source: "INMET", updatedAt: new Date() },
  });
  msgs.push(`${alerts.length} alertas INMET`);
  return { message: msgs.join(" · "), metrics: { capitais: await prisma.weather.count(), alertasInmet: alerts.length } };
}

// ---------- 6. Checador de Fatos ----------
const CLICKBAIT = /(voc[eê] n[aã]o vai acreditar|chocante|bomba!|compartilhe|corrente|viraliz|boato|hoax|milagre|segredo que|vazou!|100% garantido)/i;
export async function factAgent(): Promise<R> {
  const raws = await prisma.article.findMany({ where: { status: "RAW" }, take: 400 });
  let ok = 0, bad = 0;
  for (const a of raws) {
    let reason: string | null = null;
    const host = (() => { try { return new URL(a.link).hostname.replace(/^www\./, ""); } catch { return ""; } })();
    if (!TRUSTED_DOMAINS.some((d) => host === d || host.endsWith("." + d)) && !FEEDS.some((f) => f.domain === a.sourceDomain)) reason = `fonte não confiável (${host || "link inválido"})`;
    else if (!/^https?:\/\//.test(a.link)) reason = "link inválido";
    else if (CLICKBAIT.test(a.title) || CLICKBAIT.test(a.description)) reason = "possível boato/caça-clique";
    else if (isNoise(a.title, a.description)) reason = isNoise(a.title, a.description);
    else if (a.title.length < 15) reason = "título curto demais";
    else if (a.publishedAt.getTime() > Date.now() + 6 * 3600000) reason = "data futura suspeita";
    if (reason) { bad++; await prisma.article.update({ where: { id: a.id }, data: { status: "REJECTED", reason: `Fact-check: ${reason}`, decidedAt: new Date() } }); }
    else { ok++; await prisma.article.update({ where: { id: a.id }, data: { status: "VERIFIED" } }); }
  }
  return { message: `${ok} aprovadas · ${bad} barradas`, metrics: { aprovadas: ok, barradas: bad } };
}

// ---------- 7. Auditor de Preços ----------
async function audit(kind: string, label: string, v: number, prev?: number | null): Promise<boolean> {
  let why: string | null = null;
  if (!isFinite(v) || v <= 0) why = "valor zerado/inválido";
  else if (prev && prev > 0 && Math.abs(v / prev - 1) > 0.2) why = `anomalia ${(100 * (v / prev - 1)).toFixed(1)}% vs. anterior (${prev})`;
  if (why) await prisma.auditLog.create({ data: { kind, detail: `${label}: ${v} BLOQUEADO — ${why}` } });
  return !why;
}

export async function auditorAgent(force = false): Promise<R> {
  const msgs: string[] = [];
  let blocked = 0;
  // Câmbio com fallback BCB
  const fx = await fetchAwesome();
  let src = "AwesomeAPI";
  let quotes = fx.quotes;
  if (!quotes.length) {
    const sgs = await fetchDolarSgs();
    if (sgs) { quotes = [{ pair: "USD-BRL", bid: sgs.value, pct: 0, high: sgs.value, low: sgs.value }]; src = "BCB SGS (fallback)"; msgs.push("AwesomeAPI fora → fallback BCB"); }
  }
  for (const q of quotes) {
    const prev = await prisma.quote.findUnique({ where: { pair: q.pair } });
    if (await audit("CAMBIO", q.pair, q.bid, prev?.bid)) {
      await prisma.quote.upsert({ where: { pair: q.pair }, update: { bid: q.bid, pctChange: q.pct || 0, high: q.high, low: q.low, source: src, fetchedAt: new Date() }, create: { pair: q.pair, bid: q.bid, pctChange: q.pct || 0, high: q.high, low: q.low, source: src, fetchedAt: new Date() } });
    } else blocked++;
  }
  msgs.push(`câmbio ${quotes.map((q) => `${q.pair} ${q.bid.toFixed(3)}`).join(" · ") || "indisponível"}`);
  // Macro BCB
  const [selic, ptax] = await Promise.all([fetchSelic(), fetchPtax()]);
  const up = (key: string, label: string, value: number, unit: string, refDate: string, source: string) =>
    prisma.macro.upsert({ where: { key }, update: { value, refDate, updatedAt: new Date() }, create: { key, label, value, unit, refDate, source, updatedAt: new Date() } });
  if (selic && (await audit("MACRO", "Selic", selic.value))) await up("selic", "Selic meta", selic.value, "% a.a.", selic.date, "BCB SGS 432");
  if (ptax && (await audit("MACRO", "PTAX", ptax.value, (await prisma.macro.findUnique({ where: { key: "ptax" } }))?.value))) await up("ptax", "PTAX venda", ptax.value, "R$", ptax.date, "BCB Olinda");
  const [bandeira, salario, desoc] = await Promise.all([fetchAneelBandeira(), fetchSalarioMinimo(), fetchDesocupacao()]);
  if (bandeira) await prisma.macro.upsert({ where: { key: "aneel:bandeira" }, update: { label: bandeira.name, value: bandeira.extra, refDate: bandeira.ref, updatedAt: new Date() }, create: { key: "aneel:bandeira", label: bandeira.name, value: bandeira.extra, unit: "R$/100kWh", refDate: bandeira.ref, source: "ANEEL Dados Abertos", updatedAt: new Date() } });
  else {
    const ex = await prisma.macro.findUnique({ where: { key: "aneel:bandeira" } });
    if (!ex) await prisma.macro.create({ data: { key: "aneel:bandeira", label: "Verde", value: 0, unit: "R$/100kWh", refDate: "fallback", source: "ANEEL (fallback)", updatedAt: new Date() } });
  }
  if (salario) await up("salario_minimo", "Salário mínimo vigente", salario.value, "R$", salario.date, "BCB SGS 1619");
  if (desoc) await up("desocupacao", "Taxa de desocupação", desoc.value, "%", desoc.period, "IBGE PNAD");
  msgs.push(`Selic ${selic?.value ?? "—"} · PTAX ${ptax?.value ?? "—"} · Bandeira ${bandeira?.name ?? "cache"}`);
  // Bolsa & Ações B3 (IBOV, PETR4, VALE3, ITUB4, EMBR3)
  const stocks = await fetchStocks();
  for (const s of stocks) {
    const prev = await prisma.quote.findUnique({ where: { pair: s.pair } });
    if (await audit("BOLSA", s.pair, s.bid, prev?.bid)) {
      await prisma.quote.upsert({ where: { pair: s.pair }, update: { bid: s.bid, pctChange: s.pct, high: s.high, low: s.low, source: s.source, fetchedAt: new Date() }, create: { pair: s.pair, bid: s.bid, pctChange: s.pct, high: s.high, low: s.low, source: s.source, fetchedAt: new Date() } });
    } else blocked++;
  }
  if (stocks.length) msgs.push(`B3: ${stocks.length} ativos`);
  // Séries para sparklines (salvas em cache local)
  const [usdSer, ibovSer] = await Promise.all([fetchUsdSeries(), fetchIbovSeries()]);
  if (usdSer.length) await prisma.macro.upsert({ where: { key: "series:usd" }, update: { label: JSON.stringify(usdSer), value: usdSer[usdSer.length - 1].v, refDate: "8d", updatedAt: new Date() }, create: { key: "series:usd", label: JSON.stringify(usdSer), value: usdSer[usdSer.length - 1].v, unit: "json", refDate: "8d", source: "AwesomeAPI", updatedAt: new Date() } });
  if (ibovSer?.points.length) await prisma.macro.upsert({ where: { key: "series:ibov" }, update: { label: JSON.stringify(ibovSer), value: ibovSer.prev, refDate: "1d", updatedAt: new Date() }, create: { key: "series:ibov", label: JSON.stringify(ibovSer), value: ibovSer.prev, unit: "json", refDate: "1d", source: "Yahoo/Brapi", updatedAt: new Date() } });
  // ANP (a cada 6h)
  const anyFuel = await prisma.fuelPrice.findFirst({ orderBy: { updatedAt: "desc" } });
  if (force || !anyFuel || anyFuel.isFallback || Date.now() - anyFuel.updatedAt.getTime() > 6 * 3600000) {
    const a = await fetchAnp();
    if ("rows" in a) {
      let n = 0;
      for (const row of a.rows) {
        const prev = await prisma.fuelPrice.findUnique({ where: { uf_product: { uf: row.uf, product: row.product } } });
        if (!(await audit("COMBUSTIVEL", `${row.uf} ${row.product}`, row.price, prev && !prev.isFallback ? prev.price : null))) { blocked++; continue; }
        const d = { price: Math.round(row.price * 1000) / 1000, week: a.week, source: "ANP · resumo semanal", isFallback: false, updatedAt: new Date() };
        await prisma.fuelPrice.upsert({ where: { uf_product: { uf: row.uf, product: row.product } }, update: d, create: { uf: row.uf, product: row.product, ...d } });
        n++;
      }
      msgs.push(`ANP semana ${a.week}: ${n} preços`);
    } else {
      msgs.push(`ANP indisponível (${a.error})`);
      if (!anyFuel) {
        for (const s of STATES) for (const [p, v] of Object.entries(FALLBACK_NATIONAL)) {
          await prisma.fuelPrice.upsert({ where: { uf_product: { uf: s.uf, product: p } }, update: {}, create: { uf: s.uf, product: p, price: v, week: "estimativa", source: "Fallback (média nacional estimada)", isFallback: true, updatedAt: new Date() } });
        }
        msgs.push("fallback estimado aplicado");
      }
    }
  }
  return { message: msgs.join(" · "), metrics: { precosBloqueados: blocked } };
}

// ---------- 8. Engenheiro de Plantão ----------
export async function plantaoAgent(): Promise<R> {
  const list = apiSources();
  const res = await Promise.all(list.map(async (s) => ({ s, r: await fetchText(s.url, s.id === "anp" ? 25000 : 15000, { Range: "bytes=0-65535" }) })));
  let g = 0, y = 0, rd = 0;
  for (const { s, r } of res) {
    const okHttp = r.ok || r.status === 206;
    const status = !okHttp ? "red" : r.ms > 4000 ? "yellow" : "green";
    status === "green" ? g++ : status === "yellow" ? y++ : rd++;
    const prev = await prisma.apiHealth.findUnique({ where: { id: s.id } });
    const data = { grp: s.grp, name: s.name, url: s.url, status, latencyMs: r.ms, httpStatus: r.status || null, error: okHttp ? null : r.error ?? "falha", lastCheck: new Date(), lastOk: okHttp ? new Date() : prev?.lastOk ?? null };
    await prisma.apiHealth.upsert({ where: { id: s.id }, update: data, create: { id: s.id, ...data } });
  }
  const reds = res.filter((x) => !(x.r.ok || x.r.status === 206)).map((x) => x.s.name);
  return { message: `${g} ok · ${y} lentas · ${rd} fora${reds.length ? ` (${reds.slice(0, 3).join(", ")}${reds.length > 3 ? "…" : ""}) → fallback/cache ativo` : ""}`, metrics: { verdes: g, amarelas: y, vermelhas: rd } };
}

// ---------- 9. Editor de Capa ----------
async function aiPolish(headline: string, summary: string, impact: string): Promise<{ summary: string; impact: string } | null> {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!key) return null;
  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ contents: [{ parts: [{ text: `Reescreva em português, tom jornalístico objetivo, SEM inventar fatos.\nTítulo: ${headline}\nResumo: ${summary}\nImpacto: ${impact}\nResponda JSON {"summary":"...","impact":"..."} (impact: máx 2 frases sobre efeito no bolso do brasileiro).` }] }], generationConfig: { responseMimeType: "application/json" } }),
    });
    if (!res.ok) return null;
    const j: any = await res.json();
    const p = JSON.parse(j.candidates[0].content.parts[0].text);
    return p.summary && p.impact ? { summary: String(p.summary).slice(0, 400), impact: String(p.impact).slice(0, 400) } : null;
  } catch { return null; }
}

export async function editorAgent(): Promise<R> {
  const items = await prisma.article.findMany({ where: { status: "VERIFIED" }, take: 300 });
  const ctx = await loadCtx();
  let pub = 0, skip = 0, ai = 0;
  for (const a of items) {
    const text = `${a.title}. ${a.description}`;
    const c = classify(a.title, a.description);
    // Feed do agro/tech sem termo específico → respectiva editoria
    const cls = c ?? (a.beat === "agro" && !isNoise(a.title, a.description) ? { section: "ALIMENTOS" as const, score: 2 } : a.beat === "tech" && !isNoise(a.title, a.description) ? { section: "TECNOLOGIA" as const, score: 2 } : null);
    if (!cls) { skip++; await prisma.article.update({ where: { id: a.id }, data: { status: "REJECTED", reason: "Editor: sem relevância para as editorias", decidedAt: new Date() } }); continue; }
    const continent = continentOf(text);
    let summary = ownSummary(a.description, a.title);
    let impact = impactBox(text, cls.section, ctx);
    const headline = ownHeadline(a.title, cls.section, continent);
    if (ai < 5) { const p = await aiPolish(headline, summary, impact); if (p) { summary = p.summary; impact = p.impact; ai++; } }
    const sev = severityOf(text, cls.section);
    await prisma.article.update({ where: { id: a.id }, data: { status: "PUBLISHED", headline, summary, impact, section: cls.section, sub: subOf(cls.section, text, continent), effectTag: effectOf(text, cls.section), continent, severity: sev, urgent: isHardUrgent(a.title) || sev >= 3, decidedAt: new Date() } });
    pub++;
  }
  return { message: `${pub} publicadas · ${skip} descartadas${ai ? ` · ${ai} refinadas por IA` : " · motor determinístico"}`, metrics: { publicadas: pub, descartadas: skip } };
}

// ---------- 10. Diretor de Audiência & Capa (Trending) ----------
export async function audienciaAgent(): Promise<R> {
  const since = new Date(Date.now() - 96 * 3600000);
  const arts = await prisma.article.findMany({ where: { status: "PUBLISHED", publishedAt: { gte: since } } });
  const secBonus: Record<string, number> = { BOLSO: 24, ECONOMIA: 22, ALIMENTOS: 22, COMBUSTIVEL: 22, TECNOLOGIA: 18, GUERRA: 16, CLIMA: 12 };
  const POCKET_KW = /(dolar|selic|juros|inflacao|ipca|gasolina|diesel|etanol|glp|botijao|carne|cesta basica|imposto|tarifa|tarifaco|conta de luz|salario|petrobras|alimento)/;
  let top = 0, sum = 0;
  for (const a of arts) {
    const n = norm(`${a.headline ?? a.title} ${a.summary ?? ""} ${a.impact ?? ""}`);
    const ageH = Math.max(0, (Date.now() - a.publishedAt.getTime()) / 3600000);
    let score = (secBonus[a.section ?? ""] ?? 10) + a.severity * 12 + (a.urgent ? 12 : 0) + (a.image ? 10 : 0) + (POCKET_KW.test(n) ? 16 : 0) - Math.min(24, Math.floor(ageH / 3));
    score = Math.max(5, Math.min(100, Math.round(score)));
    if (score > top) top = score;
    sum += score;
    if (a.pocketScore !== score) await prisma.article.update({ where: { id: a.id }, data: { pocketScore: score } });
  }
  const avg = arts.length ? Math.round(sum / arts.length) : 0;
  return { message: `${arts.length} matérias pontuadas · topo ${top}/100 · média ${avg}/100`, metrics: { avaliadas: arts.length, topoScore: top, mediaScore: avg } };
}

// ---------- 11. Editor de Boletim Diário (Briefing 30s) ----------
export async function boletimAgent(): Promise<R> {
  const [usd, selic, gas, glp, ipcaAlim, ipcaCarne, topGlobal] = await Promise.all([
    prisma.quote.findUnique({ where: { pair: "USD-BRL" } }),
    prisma.macro.findUnique({ where: { key: "selic" } }),
    prisma.fuelPrice.aggregate({ where: { product: "GASOLINA" }, _avg: { price: true } }),
    prisma.fuelPrice.aggregate({ where: { product: "GLP" }, _avg: { price: true } }),
    prisma.macro.findUnique({ where: { key: "ipca:7170" } }),
    prisma.macro.findUnique({ where: { key: "ipca:7283" } }),
    prisma.article.findFirst({ where: { status: "PUBLISHED", section: { in: ["GUERRA", "ECONOMIA"] } }, orderBy: [{ pocketScore: "desc" }, { publishedAt: "desc" }] }),
  ]);
  const fmt = (n?: number | null, d = 2) => (n == null ? "—" : n.toFixed(d).replace(".", ","));
  const dir = usd ? (usd.pctChange >= 0 ? `alta de ${fmt(usd.pctChange)}%` : `queda de ${fmt(Math.abs(usd.pctChange))}%`) : "";
  const b1 = `Câmbio & Juros: Dólar comercial em R$ ${fmt(usd?.bid, 3)}${dir ? ` (${dir} hoje)` : ""}; taxa Selic em ${fmt(selic?.value)}% a.a.`;
  const b2 = `Preços & Bolso: Gasolina média no país a R$ ${fmt(gas._avg.price)}/L e botijão GLP a R$ ${fmt(glp._avg.price)}; alimentos no IPCA a ${fmt(ipcaAlim?.value)}% no mês (carnes ${fmt(ipcaCarne?.value)}%).`;
  const b3 = `Alerta Global: ${topGlobal ? (topGlobal.headline ?? topGlobal.title) : "Monitoramento internacional sem alertas críticos nas últimas horas."}`;
  const ref = new Date().toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  const items = [["briefing:1", b1, 1], ["briefing:2", b2, 2], ["briefing:3", b3, 3]] as const;
  for (const [key, label, value] of items) {
    await prisma.macro.upsert({ where: { key }, update: { label, value, refDate: ref, updatedAt: new Date() }, create: { key, label, value, unit: "briefing", refDate: ref, source: "Agente Boletim 30s", updatedAt: new Date() } });
  }
  return { message: `Boletim 30s atualizado às ${ref} (3 tópicos)`, metrics: { atualizado: ref } };
}

// ---------- 12. Guardião de SEO & Metadados Sociais ----------
function enrichSeoTitle(title: string, section: string | null): string {
  const n = norm(title);
  if (title.length > 78) return title;
  if (/(dolar|ibovespa|gasolina|etanol|diesel|glp|botijao|carne|arroz|feijao)/.test(n) && !/\bhoje\b/.test(n)) {
    return `${title} hoje`;
  }
  if (/(pix|inss|fgts|imposto|irpf|mei|bolsa familia|salario minimo)/.test(n) && !/(como funciona|quem tem direito|valor|prazo)/.test(n)) {
    return `${title}: valor, prazo e quem tem direito`;
  }
  if (section === "ECONOMIA" && /(selic|juros|tarifa|conta de luz)/.test(n) && !/\b(preco|valor|hoje)\b/.test(n)) {
    return `${title} — impacto no bolso hoje`;
  }
  return title;
}

export async function seoAgent(): Promise<R> {
  const items = await prisma.article.findMany({ where: { status: "PUBLISHED", OR: [{ slug: null }, { seoDesc: null }, { seoTags: null }] }, take: 300 });
  const TAG_KW = ["dolar", "selic", "juros", "inflacao", "gasolina", "diesel", "etanol", "glp", "carne", "soja", "milho", "cafe", "imposto", "tarifa", "guerra", "ucrania", "israel", "china", "eua", "el nino", "pix", "mei", "ia"];
  let updated = 0;
  for (const a of items) {
    const title = enrichSeoTitle(a.headline ?? a.title, a.section);
    const base = norm(title).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 68);
    const slug = `${base || "noticia"}-${a.id}`;
    const rawDesc = `${a.summary ?? title}${a.impact ? ` | O que muda no seu bolso: ${a.impact}` : ""}`;
    const seoDesc = rawDesc.length > 158 ? rawDesc.slice(0, 155).trimEnd() + "…" : rawDesc;
    const n = norm(`${title} ${a.summary ?? ""}`);
    const tags = new Set<string>([a.section?.toLowerCase() ?? "noticias", ...(a.sub ? [a.sub.toLowerCase()] : []), ...(a.continent && a.continent !== "Global" ? [a.continent.toLowerCase()] : [])]);
    for (const k of TAG_KW) if (n.includes(k)) tags.add(k);
    await prisma.article.update({ where: { id: a.id }, data: { slug, seoDesc, seoTags: [...tags].slice(0, 6).join(", ") } });
    updated++;
  }
  return { message: `${updated} matérias otimizadas para SEO/OpenGraph`, metrics: { otimizadas: updated } };
}

// ---------- 13. Curador Visual & Mídia Contextual ----------
const THEME_RULES: [RegExp, string][] = [
  [/(desmatamento|amazonia|floresta|ibama|meio ambiente)/, "/themes/desmatamento.svg"],
  [/(queimada|incendio|fogo)/, "/themes/queimadas.svg"],
  [/(soja|milho|trigo|cafe|safra|lavoura|agro|arroz|feijao|colheita)/, "/themes/soja-agro.svg"],
  [/(carne|boi|gado|pecuaria|frango|suino|picanha|abate)/, "/themes/carne-gado.svg"],
  [/(petroleo|gasolina|diesel|etanol|glp|botijao|refinaria|petrobras|combustivel)/, "/themes/petroleo-gasolina.svg"],
  [/(bolsa|ibovespa|acoes|acao|b3|vale3|petr4|itub4|embraer|investimento|mercado financeiro)/, "/themes/bolsa-acoes.svg"],
  [/(dolar|cambio|euro|selic|juros|copom|banco central)/, "/themes/dolar-cambio.svg"],
  [/(guerra|missil|bombardeio|ataque|ucrania|russia|israel|gaza|hamas|nuclear|militar)/, "/themes/guerra-misseis.svg"],
  [/(el nino|la nina|chuva|seca|estiagem|clima|temporal|ciclone|frio|calor)/, "/themes/clima-chuva.svg"],
  [/(inteligencia artificial|\bia\b|chatgpt|openai|gemini|claude|nvidia|hacker|golpe|pix|tecnologia|big tech)/, "/themes/tech-ia.svg"],
];

function thematicImage(text: string, section: string | null): string {
  const n = norm(text);
  for (const [re, path] of THEME_RULES) if (re.test(n)) return path;
  if (section === "GUERRA") return "/themes/guerra-misseis.svg";
  if (section === "COMBUSTIVEL") return "/themes/petroleo-gasolina.svg";
  if (section === "ALIMENTOS") return "/themes/soja-agro.svg";
  if (section === "CLIMA") return "/themes/clima-chuva.svg";
  if (section === "TECNOLOGIA") return "/themes/tech-ia.svg";
  return "/themes/economia-geral.svg";
}

async function extractOgImage(url: string): Promise<string | null> {
  const r = await fetchText(url, 8000, { Range: "bytes=0-65535" });
  if (!r.ok && r.status !== 206) return null;
  const m =
    r.text.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["']/i) ??
    r.text.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i);
  const img = m?.[1] ? safeUrl(m[1]) : null;
  if (!img || BAD_IMG_RE.test(img)) return null;
  return img.replace(/^http:\/\//, "https://");
}

export async function curadorAgent(): Promise<R> {
  const pub = await prisma.article.findMany({ where: { status: "PUBLISHED" }, orderBy: { publishedAt: "desc" }, take: 200 });
  const missing = pub.filter((a) => !a.image || BAD_IMG_RE.test(a.image));
  let ogCount = 0, themeCount = 0;
  // Passo 1: tenta og:image em paralelo (lotes de 10 para não sobrecarregar)
  for (let i = 0; i < missing.length; i += 10) {
    const batch = missing.slice(i, i + 10);
    await Promise.all(batch.map(async (a) => {
      const og = await extractOgImage(a.link);
      if (og) { ogCount++; await prisma.article.update({ where: { id: a.id }, data: { image: og } }); }
      else {
        themeCount++;
        await prisma.article.update({ where: { id: a.id }, data: { image: thematicImage(`${a.headline ?? a.title} ${a.description}`, a.section) } });
      }
    }));
  }
  return { message: `${missing.length} curadas (${ogCount} og:image reais · ${themeCount} temáticas)`, metrics: { curadas: missing.length, ogReais: ogCount, tematicas: themeCount } };
}

// ---------- 14. Zelador de Banco & Performance ----------
export async function zeladorAgent(): Promise<R> {
  const d5 = new Date(Date.now() - 5 * 86400000);
  const d14 = new Date(Date.now() - 14 * 86400000);
  const d7 = new Date(Date.now() - 7 * 86400000);
  const d2 = new Date(Date.now() - 2 * 86400000);
  const [rej, oldPub, runs, logins, audits] = await Promise.all([
    prisma.article.deleteMany({ where: { status: "REJECTED", fetchedAt: { lt: d5 } } }),
    prisma.article.deleteMany({ where: { status: "PUBLISHED", publishedAt: { lt: d14 } } }),
    prisma.agentRun.deleteMany({ where: { startedAt: { lt: d7 } } }),
    prisma.loginAttempt.deleteMany({ where: { at: { lt: d2 } } }),
    prisma.auditLog.deleteMany({ where: { at: { lt: d14 } } }),
  ]);
  await prisma.$executeRawUnsafe("PRAGMA optimize").catch(() => {});
  const totalArt = await prisma.article.count();
  return { message: `Limpeza: -${rej.count} barradas, -${oldPub.count} antigas, -${runs.count} logs · ${totalArt} artigos no banco`, metrics: { removidas: rej.count + oldPub.count, artigosAtivos: totalArt } };
}

// ---------- 15. Repórter de Tecnologia, IA & Segurança Digital ----------
export async function techAgent(): Promise<R> {
  const r = await ingestFeeds(FEEDS.filter((f) => f.beat === "tech"));
  return { message: `${r.added} novas / ${r.seen} lidas${r.failed.length ? ` · falhas: ${r.failed.length}` : ""}`, metrics: { coletadasTech: r.added, falhasFeed: r.failed.length } };
}

// ---------- 1. Diretor (orquestrador) ----------
export async function diretorAgent(opts: { force?: boolean } = {}): Promise<R> {
  const { runAgent } = await import("./registry");
  const f = opts.force ?? false;
  const steps: [string, () => Promise<R>][] = [
    ["plantao", plantaoAgent], ["auditor", () => auditorAgent(f)], ["clima", () => climaAgent(f)],
    ["intl", intlAgent], ["bolso", bolsoAgent], ["agro", () => agroAgent(f)], ["tech", techAgent],
    ["fact", factAgent], ["editor", editorAgent], ["curador", curadorAgent], ["audiencia", audienciaAgent], ["boletim", boletimAgent], ["seo", seoAgent], ["zelador", zeladorAgent],
  ];
  const out: string[] = [];
  let fails = 0;
  // Fase 1 (coleta) em paralelo; fase 2 (checagem → edição → curadoria → audiência/boletim/SEO → zelador) em sequência
  const collect = steps.slice(0, 7);
  const rs = await Promise.all(collect.map(([id, fn]) => runAgent(id, fn).then((r) => ({ id, ...r }))));
  for (const r of rs) { if (!r.ok) fails++; out.push(`${r.id}:${r.ok ? "ok" : "ERRO"}`); }
  for (const [id, fn] of steps.slice(7)) { const r = await runAgent(id, fn); if (!r.ok) fails++; out.push(`${id}:${r.ok ? "ok" : "ERRO"}`); }
  const pending = await prisma.article.count({ where: { status: { in: ["RAW", "VERIFIED"] } } });
  return { message: `Ciclo 15 agentes (${out.join(", ")}) · fila: ${pending}`, metrics: { ciclos: ((await prisma.agentRun.count({ where: { agentId: "diretor" } })) || 0) + 1, falhasUltimoCiclo: fails } };
}

export { norm };
