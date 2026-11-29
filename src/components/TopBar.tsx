"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSun, RefreshCw, Search, Sun, X } from "lucide-react";
import { STATES, weatherLabel } from "../lib/states";

type SparkPt = { t: string; v: number };
const brl = (n?: number | null, d = 2) => (n == null ? "—" : n.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }));

function WxIcon({ code, size = 18 }: { code?: number; size?: number }) {
  if (code == null || code <= 2) return code === 0 ? <Sun size={size} strokeWidth={1.6} className="text-zinc-200" /> : <CloudSun size={size} strokeWidth={1.6} className="text-zinc-200" />;
  if (code === 3) return <Cloud size={size} strokeWidth={1.6} className="text-zinc-300" />;
  if (code === 45 || code === 48) return <CloudFog size={size} strokeWidth={1.6} className="text-zinc-300" />;
  if (code >= 95) return <CloudLightning size={size} strokeWidth={1.6} className="text-[#FF4500]" />;
  if (code >= 51) return <CloudRain size={size} strokeWidth={1.6} className="text-zinc-200" />;
  return <CloudSun size={size} strokeWidth={1.6} className="text-zinc-200" />;
}

function Sparkline({ points, prev, up, dec = 2, prefix = "" }: { points: SparkPt[]; prev?: number; up: boolean; dec?: number; prefix?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!points || points.length < 2) return <div className="h-12 w-24 shrink-0" />;
  const W = 96, H = 48, pad = 5;
  const vals = points.map((p) => p.v);
  if (prev != null && isFinite(prev)) vals.push(prev);
  const min = Math.min(...vals), max = Math.max(...vals);
  const span = max - min || 1;
  const x = (i: number) => pad + (i / (points.length - 1)) * (W - pad * 2);
  const y = (v: number) => H - pad - ((v - min) / span) * (H - pad * 2);
  const poly = points.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const color = up ? "#a3e635" : "#f87171";
  const last = points.length - 1;
  const active = hover != null ? points[hover] : null;

  return (
    <div className="relative h-12 w-24 shrink-0 select-none" onMouseLeave={() => setHover(null)}>
      {active && (
        <div className="pointer-events-none absolute -top-6 right-0 z-20 whitespace-nowrap rounded-sm border border-zinc-700 bg-[#0A0A0A] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
          {active.t} · {prefix}{brl(active.v, dec)}
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full overflow-visible">
        {prev != null && isFinite(prev) && (
          <line x1={pad} x2={W - pad} y1={y(prev)} y2={y(prev)} stroke="#71717a" strokeOpacity="0.6" strokeWidth="1" strokeDasharray="2 2" />
        )}
        <polyline fill="none" stroke={color} strokeWidth="2" strokeLinecap="square" strokeLinejoin="miter" points={poly} />
        <circle cx={x(0)} cy={y(points[0].v)} r="2" fill={color} fillOpacity="0.7" />
        <circle cx={x(last)} cy={y(points[last].v)} r="3" fill={color} />
        <circle cx={x(last)} cy={y(points[last].v)} r="6" fill={color} fillOpacity="0.22" />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.v)} r="5" fill="transparent" className="cursor-crosshair" onMouseEnter={() => setHover(i)} />
        ))}
      </svg>
    </div>
  );
}

export default function TopBar({ updatedAt }: { updatedAt?: string | null }) {
  const router = useRouter();
  const [uf, setUf] = useState("SP");
  const [d, setD] = useState<any>(null);
  const [q, setQ] = useState("");
  const [spin, setSpin] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const s = localStorage.getItem("uf");
    if (s) setUf(s);
    const onUf = (e: Event) => {
      const next = String((e as CustomEvent).detail || "");
      if (next && next !== uf) setUf(next);
    };
    window.addEventListener("am-uf", onUf);
    return () => window.removeEventListener("am-uf", onUf);
  }, [uf]);

  useEffect(() => {
    let alive = true;
    const load = () => {
      setLoading(true);
      fetch(`/api/public/state?uf=${uf}`)
        .then((r) => r.json())
        .then((j) => alive && setD(j))
        .catch(() => {})
        .finally(() => alive && setLoading(false));
    };
    load();
    const t = setInterval(load, 120000);
    return () => { alive = false; clearInterval(t); };
  }, [uf]);

  const changeUf = (next: string) => {
    setUf(next);
    localStorage.setItem("uf", next);
    window.dispatchEvent(new CustomEvent("am-uf", { detail: next }));
  };

  const emitSearch = (val: string) => {
    setQ(val);
    window.dispatchEvent(new CustomEvent("am-search", { detail: val }));
  };

  const gas = d?.fuel?.find((f: any) => f.product === "GASOLINA");
  const eth = d?.fuel?.find((f: any) => f.product === "ETANOL");
  const w = d?.weather;
  const usdPts: SparkPt[] = d?.series?.usd ?? [];
  const ibovPts: SparkPt[] = d?.series?.ibov?.points ?? [];
  const ibovPrev: number | undefined = d?.series?.ibov?.prev;
  const gasPts: SparkPt[] = d?.series?.gas ?? [];

  return (
    <header className="bg-[#0A0A0A] text-white">
      {/* Masthead Editorial */}
      <div className="border-b border-zinc-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5 font-mono text-[10px] tracking-widest text-zinc-400">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#FF4500]" />
            <span>RIO DE JANEIRO · EDIÇÃO EM TEMPO REAL</span>
          </div>
          <span>{updatedAt ? `ATUALIZADO ÀS ${updatedAt}` : "REDAÇÃO CONTÍNUA"}</span>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <a href="/" className="font-display flex shrink-0 items-baseline gap-1.5 text-2xl font-bold tracking-tight">
          <span className="text-[#FF4500]">ALERTA</span>
          <span className="text-white">MUNDO</span>
        </a>

        <div className="relative min-w-[180px] flex-1 max-w-md">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => emitSearch(e.target.value)}
            placeholder="Buscar: gasolina, carne, dólar, Rússia..."
            aria-label="Buscar notícias"
            className="w-full rounded-sm border border-zinc-700 bg-zinc-900 py-1.5 pl-8 pr-7 text-xs text-white placeholder:text-zinc-500 transition-colors focus:border-[#FF4500] focus:outline-none"
          />
          {q && (
            <button onClick={() => emitSearch("")} aria-label="Limpar busca" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white">
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => {
              setSpin(true);
              setLoading(true);
              router.refresh();
              fetch(`/api/public/state?uf=${uf}`).then((r) => r.json()).then((j) => setD(j)).finally(() => { setLoading(false); setTimeout(() => setSpin(false), 500); });
            }}
            title="Recarregar dados agora"
            aria-label="Recarregar dados agora"
            className="rounded-sm border border-zinc-700 bg-zinc-900 p-1.5 text-zinc-300 transition-colors hover:border-[#FF4500] hover:text-white"
          >
            <RefreshCw size={14} className={spin ? "animate-spin text-[#FF4500]" : ""} />
          </button>
          <label className="flex items-center gap-1.5 font-mono text-xs font-bold text-zinc-400">
            <span className="hidden sm:inline">UF</span>
            <select value={uf} onChange={(e) => changeUf(e.target.value)} className="rounded-sm border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-xs font-bold text-white focus:border-[#FF4500] focus:outline-none">
              {STATES.map((s) => <option key={s.uf} value={s.uf}>{s.name} ({s.uf})</option>)}
            </select>
          </label>
        </div>
      </div>

      {/* Barra Terminal Financeiro: 5 Cards Alinhados na Mesma Linha */}
      <div className="border-t border-zinc-800">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-px bg-zinc-800 sm:grid-cols-2 lg:grid-cols-5">
          {/* 1. Dólar Comercial */}
          <div className={`flex h-full min-h-[76px] items-center justify-between gap-2 bg-[#0A0A0A] px-3.5 py-2 ${loading && !d ? "animate-pulse opacity-75" : ""}`}>
            <div className="min-w-0">
              <p className="truncate font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">Dólar Comercial</p>
              <p className="font-mono text-lg font-bold leading-tight" style={{ color: d?.usd?.pctChange > 0 ? "#f87171" : "#a3e635" }}>
                {d?.usd ? `R$ ${brl(d.usd.bid, 2)}` : "—"}
              </p>
              <p className="truncate font-mono text-[11px] text-zinc-400">
                {d?.usd ? `${d.usd.pctChange >= 0 ? "+" : ""}${brl(d.usd.pctChange)}% · EUR ${brl(d.eur?.bid)}` : "aguardando"}
              </p>
            </div>
            <Sparkline points={usdPts} prev={usdPts[0]?.v} up={(d?.usd?.pctChange ?? 0) >= 0} dec={3} prefix="R$ " />
          </div>

          {/* 2. Ibovespa */}
          <div className={`flex h-full min-h-[76px] items-center justify-between gap-2 bg-[#0A0A0A] px-3.5 py-2 ${loading && !d ? "animate-pulse opacity-75" : ""}`}>
            <div className="min-w-0">
              <p className="truncate font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">Ibovespa</p>
              <p className="truncate font-mono text-lg font-bold leading-tight text-white">
                {d?.ibov ? `${Math.round(d.ibov.bid).toLocaleString("pt-BR")} pts` : "—"}
              </p>
              <p className="truncate font-mono text-[11px] font-bold" style={{ color: (d?.ibov?.pctChange ?? 0) >= 0 ? "#a3e635" : "#f87171" }}>
                {d?.ibov ? `${d.ibov.pctChange >= 0 ? "+" : ""}${brl(d.ibov.pctChange)}%` : "aguardando"}
              </p>
            </div>
            <Sparkline points={ibovPts} prev={ibovPrev} up={(d?.ibov?.pctChange ?? 0) >= 0} dec={0} />
          </div>

          {/* 3. Gasolina (Estado) */}
          <div className={`flex h-full min-h-[76px] items-center justify-between gap-2 bg-[#0A0A0A] px-3.5 py-2 ${loading ? "animate-pulse opacity-75" : ""}`}>
            <div className="min-w-0">
              <p className="truncate font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">Gasolina · {uf}</p>
              <p className="font-mono text-lg font-bold leading-tight text-[#FF4500]">{gas ? `R$ ${brl(gas.price)}` : "—"}</p>
              <p className="truncate font-mono text-[11px] text-zinc-400">{eth ? `Etanol R$ ${brl(eth.price)}` : "aguardando"}</p>
            </div>
            <Sparkline points={gasPts} prev={gasPts[0]?.v} up={false} dec={2} prefix="R$ " />
          </div>

          {/* 4. Tempo (Estado) */}
          <div className={`flex h-full min-h-[76px] items-center justify-between gap-2 bg-[#0A0A0A] px-3.5 py-2 ${loading ? "animate-pulse opacity-75" : ""}`}>
            <div className="min-w-0">
              <p className="truncate font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">Tempo · {d?.weather?.city ?? uf}</p>
              <p className="font-mono text-lg font-bold leading-tight text-white">{w ? `${Math.round(w.temp)}°C` : "—"}</p>
              <p className="truncate text-[11px] text-zinc-400">{w ? `${Math.round(w.tmin)}°/${Math.round(w.tmax)}° · ${weatherLabel(w.code)}` : "aguardando"}</p>
            </div>
            <WxIcon code={w?.code} size={22} />
          </div>

          {/* 5. Pacífico (NOAA) / Risco Bolso */}
          <div className="flex h-full min-h-[76px] flex-col justify-between bg-[#0A0A0A] px-3.5 py-2">
            <div className="flex items-center justify-between gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              <span className="truncate">NOAA: <b className="text-white">{d?.enso ? d.enso.phase : "—"}</b></span>
              <span className="shrink-0" title={d?.risk?.parts?.map((p: any) => `${p.label}: ${p.points}`).join("\n")}>RISCO {d?.risk?.score ?? 0}/100</span>
            </div>
            <p className="font-display text-base font-bold leading-tight" style={{ color: d?.risk?.color }}>{d?.risk ? d.risk.level : "—"}</p>
            <div className="h-1.5 w-full overflow-hidden bg-zinc-800">
              <div className="h-full transition-all duration-300" style={{ width: `${d?.risk?.score ?? 0}%`, background: d?.risk?.color }} />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
