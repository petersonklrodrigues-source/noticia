import { fetchJson, fetchText } from "../http";

export type FxQuote = { pair: string; bid: number; pct: number; high: number; low: number };

export async function fetchAwesome(): Promise<{ quotes: FxQuote[]; error?: string }> {
  const r = await fetchJson<any>("https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL", 12000);
  if (!r.data) return { quotes: [], error: r.error };
  const quotes: FxQuote[] = [];
  for (const [k, p] of [["USDBRL", "USD-BRL"], ["EURBRL", "EUR-BRL"]] as const) {
    const q = r.data[k];
    if (q) quotes.push({ pair: p, bid: parseFloat(q.bid), pct: parseFloat(q.pctChange), high: parseFloat(q.high), low: parseFloat(q.low) });
  }
  return { quotes };
}

const bcbSgs = async (n: number) => {
  const r = await fetchJson<{ data: string; valor: string }[]>(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${n}/dados/ultimos/1?formato=json`, 12000);
  const row = r.data?.[0];
  return row ? { value: parseFloat(row.valor), date: row.data } : null;
};

export const fetchSelic = () => bcbSgs(432);
export const fetchIpcaBcb = () => bcbSgs(433);
export const fetchDolarSgs = () => bcbSgs(1);
export const fetchSalarioMinimo = () => bcbSgs(1619);

/** Bandeira Tarifária ANEEL (CKAN dados abertos). */
export async function fetchAneelBandeira(): Promise<{ name: string; extra: number; ref: string } | null> {
  const url = "https://dadosabertos.aneel.gov.br/api/3/action/datastore_search?resource_id=0591b8f6-fe54-437b-b72b-1aa2efd46e42&limit=1&sort=DatCompetencia%20desc";
  const r = await fetchJson<any>(url, 15000);
  const rec = r.data?.result?.records?.[0];
  if (!rec?.NomBandeiraAcionada) return null;
  const extra = parseFloat(String(rec.VlrAdicionalBandeira ?? "0").replace(",", ".")) || 0;
  return { name: String(rec.NomBandeiraAcionada), extra, ref: String(rec.DatCompetencia ?? "").slice(0, 7) };
}

/** Taxa de desocupação (PNAD Contínua · IBGE SIDRA tabela 6381, var 4099). */
export async function fetchDesocupacao(): Promise<{ value: number; period: string } | null> {
  const r = await fetchJson<any[]>("https://apisidra.ibge.gov.br/values/t/6381/n1/all/v/4099/p/last", 15000);
  const row = r.data?.[1];
  if (!row) return null;
  const v = parseFloat(row.V);
  return isNaN(v) ? null : { value: v, period: String(row.D3N ?? "") };
}

/** Alertas severos do INMET (RSS público). */
export async function fetchInmetAlerts(): Promise<{ title: string; link: string; severity: string }[]> {
  const r = await fetchText("https://apiprevmet3.inmet.gov.br/avisos/rss", 15000);
  if (!r.ok) return [];
  const items = [...r.text.matchAll(/<item>[\s\S]*?<title>([^<]+)<\/title>[\s\S]*?<link>([^<]+)<\/link>[\s\S]*?<\/item>/gi)];
  const out: { title: string; link: string; severity: string }[] = [];
  for (const m of items) {
    const title = m[1].trim();
    const link = m[2].trim();
    const sev = /Grande Perigo/i.test(title) ? "Grande Perigo" : /Perigo\b/i.test(title) && !/Potencial/i.test(title) ? "Perigo" : "Potencial";
    if (sev !== "Potencial") out.push({ title, link, severity: sev });
    if (out.length >= 6) break;
  }
  return out;
}

export async function fetchPtax(): Promise<{ value: number; date: string } | null> {
  const d = (x: Date) => `${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}-${x.getFullYear()}`;
  const now = new Date();
  const url = `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@di,dataFinalCotacao=@df)?@di='${d(new Date(now.getTime() - 7 * 86400000))}'&@df='${d(now)}'&$top=1&$orderby=dataHoraCotacao%20desc&$format=json`;
  const r = await fetchJson<any>(url, 12000);
  const row = r.data?.value?.[0];
  if (row) return { value: Number(row.cotacaoVenda), date: String(row.dataHoraCotacao).slice(0, 10) };
  return null;
}

export async function fetchNoaaOni(): Promise<{ oni: number; season: string; year: number } | null> {
  const r = await fetchText("https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt", 15000);
  if (!r.ok) return null;
  const rows = r.text.split(/\r?\n/).map((l) => l.trim().split(/\s+/)).filter((p) => p.length >= 4 && /^\d{4}$/.test(p[1]) && !isNaN(parseFloat(p[3])));
  const last = rows[rows.length - 1];
  if (!last) return null;
  return { season: last[0], year: parseInt(last[1], 10), oni: parseFloat(last[3]) };
}

export function classifyEnso(oni: number) {
  const a = Math.abs(oni);
  const phase = oni >= 0.5 ? "El Niño" : oni <= -0.5 ? "La Niña" : "Neutro";
  const strength = phase === "Neutro" ? "—" : a >= 2 ? "Muito forte" : a >= 1.5 ? "Forte" : a >= 1 ? "Moderado" : "Fraco";
  return { phase, strength };
}

export type WxRow = { temp: number; feels: number; humidity: number; wind: number; precip: number; code: number; tmax: number; tmin: number; rainProb: number };

export async function fetchWeather(points: { lat: number; lon: number }[]): Promise<WxRow[] | null> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${points.map((p) => p.lat).join(",")}&longitude=${points.map((p) => p.lon).join(",")}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=America%2FSao_Paulo&forecast_days=1`;
  const r = await fetchJson<any>(url, 25000);
  if (!r.data) return null;
  const arr = Array.isArray(r.data) ? r.data : [r.data];
  return arr.map((o: any) => ({
    temp: o.current.temperature_2m, feels: o.current.apparent_temperature, humidity: o.current.relative_humidity_2m, wind: o.current.wind_speed_10m,
    precip: o.current.precipitation, code: o.current.weather_code, tmax: o.daily.temperature_2m_max[0], tmin: o.daily.temperature_2m_min[0], rainProb: o.daily.precipitation_probability_max[0] ?? 0,
  }));
}

/** IPCA por subitem — IBGE/SIDRA tabela 7060 (v63 = variação mensal, v2265 = acumulada 12 meses). */
export async function fetchIpcaItems(codes: string[]): Promise<{ code: string; monthly: number; year: number | null; period: string }[] | null> {
  const r = await fetchJson<any[]>(`https://apisidra.ibge.gov.br/values/t/7060/n1/all/v/63,2265/p/last/c315/${codes.join(",")}`, 30000);
  if (!r.data || r.data.length < 2) return null;
  const map = new Map<string, { code: string; monthly: number; year: number | null; period: string }>();
  for (const row of r.data.slice(1)) {
    const v = parseFloat(row.V);
    const code = String(row.D4C);
    const cur = map.get(code) ?? { code, monthly: NaN, year: null, period: String(row.D3N) };
    if (String(row.D2C) === "63") cur.monthly = v;
    else if (String(row.D2C) === "2265" && !isNaN(v)) cur.year = v;
    map.set(code, cur);
  }
  return [...map.values()].filter((x) => !isNaN(x.monthly));
}

export type StockQuote = { pair: string; bid: number; pct: number; high: number; low: number; source: string };
export type SparkPoint = { t: string; v: number };

export async function fetchUsdSeries(): Promise<SparkPoint[]> {
  const r = await fetchJson<any[]>("https://economia.awesomeapi.com.br/json/daily/USD-BRL/8", 10000);
  if (!Array.isArray(r.data) || !r.data.length) return [];
  return [...r.data]
    .reverse()
    .map((d) => ({
      t: new Date(Number(d.timestamp) * 1000).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
      v: parseFloat(d.bid),
    }))
    .filter((p) => !isNaN(p.v));
}

export async function fetchIbovSeries(): Promise<{ prev: number; points: SparkPoint[] } | null> {
  const brapi = await fetchJson<any>("https://brapi.dev/api/quote/%5EBVSP?range=1d&interval=15m", 6000);
  const bHist = brapi.data?.results?.[0]?.historicalDataPrice;
  if (Array.isArray(bHist) && bHist.length > 2) {
    const pts = bHist
      .filter((x: any) => typeof x.close === "number")
      .slice(-24)
      .map((x: any) => ({
        t: new Date(x.date * 1000).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }),
        v: Number(x.close),
      }));
    const prev = Number(brapi.data.results[0].regularMarketPreviousClose ?? pts[0]?.v ?? 0);
    if (pts.length) return { prev, points: pts };
  }
  const r = await fetchJson<any>("https://query1.finance.yahoo.com/v8/finance/chart/%5EBVSP?interval=15m&range=1d", 10000);
  const res = r.data?.chart?.result?.[0];
  if (!res) return null;
  const ts: number[] = res.timestamp ?? [];
  const closes: (number | null)[] = res.indicators?.quote?.[0]?.close ?? [];
  const pts: SparkPoint[] = [];
  for (let i = 0; i < ts.length; i++) {
    const v = closes[i];
    if (typeof v === "number" && !isNaN(v)) {
      pts.push({ t: new Date(ts[i] * 1000).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }), v: Math.round(v) });
    }
  }
  const prev = Number(res.meta?.chartPreviousClose ?? res.meta?.previousClose ?? pts[0]?.v ?? 0);
  return pts.length ? { prev, points: pts.slice(-24) } : null;
}

/** Bolsa & Ações (Zero-Key): tenta brapi.dev e usa Yahoo Finance público como fallback automático. */
export async function fetchStocks(): Promise<StockQuote[]> {
  const out: StockQuote[] = [];
  const brapi = await fetchJson<any>("https://brapi.dev/api/quote/PETR4,VALE3,ITUB4,EMBR3", 8000);
  if (brapi.data?.results?.length) {
    for (const r of brapi.data.results) {
      if (typeof r.regularMarketPrice === "number") {
        out.push({ pair: r.symbol, bid: r.regularMarketPrice, pct: Number(r.regularMarketChangePercent ?? 0), high: Number(r.regularMarketDayHigh ?? r.regularMarketPrice), low: Number(r.regularMarketDayLow ?? r.regularMarketPrice), source: "brapi.dev" });
      }
    }
  }
  const targets: [string, string][] = [["^BVSP", "IBOV"], ["PETR4.SA", "PETR4"], ["VALE3.SA", "VALE3"], ["ITUB4.SA", "ITUB4"], ["EMBR3.SA", "EMBR3"]];
  const missing = targets.filter(([, pair]) => !out.some((o) => o.pair === pair));
  if (missing.length) {
    const res = await Promise.all(missing.map(async ([sym, pair]) => {
      const r = await fetchJson<any>(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=2d`, 10000);
      const m = r.data?.chart?.result?.[0]?.meta;
      if (!m || typeof m.regularMarketPrice !== "number") return null;
      const prev = Number(m.chartPreviousClose || m.previousClose || m.regularMarketPrice);
      const pct = prev > 0 ? ((m.regularMarketPrice - prev) / prev) * 100 : 0;
      return { pair, bid: m.regularMarketPrice, pct: Math.round(pct * 100) / 100, high: Number(m.regularMarketDayHigh ?? m.regularMarketPrice), low: Number(m.regularMarketDayLow ?? m.regularMarketPrice), source: "Yahoo Finance (B3)" };
    }));
    for (const x of res) if (x) out.push(x);
  }
  return out;
}
