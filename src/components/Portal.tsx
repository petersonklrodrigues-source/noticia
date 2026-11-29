"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Check, ChevronDown, ChevronUp, Cloud, CloudFog, CloudLightning, CloudRain, CloudSun, Copy, Moon, Sun, X } from "lucide-react";
import { SECTIONS, sectionOf, type SectionKey } from "../lib/sections";
import { FOOD_ITEMS } from "../lib/food";
import { STATES, weatherLabel } from "../lib/states";
import AdSlot from "./AdSlot";

export type Art = { id: number; headline: string | null; title: string; summary: string | null; impact: string | null; source: string; link: string; publishedAt: string; updatedAt: string | null; section: string | null; sub: string | null; effectTag: string | null; continent: string | null; image: string | null; severity: number; urgent: boolean; pocketScore: number; slug: string | null; seoTags: string | null };
export type Fuel = { uf: string; product: string; price: number; week: string; isFallback: boolean };
export type Wx = { uf: string; city: string; temp: number; feels: number; humidity: number; wind: number; precip: number; tmax: number; tmin: number; code: number; rainProb: number };
export type Food = { code: string; monthly: number; year: number | null; period: string };
export type Enso = { oni: number; season: string; year: number; phase: string; strength: string } | null;
export type Briefing = { bullets: string[]; updatedAt: string | null };
export type QuoteItem = { pair: string; bid: number; pctChange: number; source: string };
export type InmetAlert = { title: string; link: string; severity: string };
export type MacroSummary = {
  selic: number | null;
  ipcaGeral: number | null;
  bandeira: { name: string; extra: number; ref: string } | null;
  salario: { value: number; ref: string } | null;
  desocupacao: { value: number; ref: string } | null;
};

const BLACK = "#0A0A0A", ORANGE = "#FF4500";
const brl = (n: number, d = 2) => n.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function relTime(iso: string): string {
  const diffMin = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 60) return `HÁ ${diffMin} MIN`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return `HÁ ${h}H`;
  return when(iso).split(",")[0];
}

const tidySummary = (s?: string | null) =>
  (s ?? "")
    .replace(/\s*(Leia mais|Saiba mais|Veja tamb[eé]m|Foto:|Crédito:|Imagem:).*$/i, "")
    .replace(/\s+[-|–—]\s+(G1|CNN Brasil|BBC|InfoMoney|Agência Brasil|DW Brasil|Tecnoblog|Canaltech|Olhar Digital).*$/i, "")
    .trim();

const GENERIC_IMPACT = /^(Impacto direto no orçamento doméstico|Instabilidade global costuma refletir|Notícia de impacto econômico|Mudanças tecnológicas impactam|Variações nos preços de alimentos chegam direto|Variações nesses preços chegam ao orçamento|O clima afeta a oferta de alimentos|Movimentos das Big Techs afetam ferramentas)/i;
const cleanImpact = (imp?: string | null) => (imp && !GENERIC_IMPACT.test(imp.trim()) ? imp.trim() : null);

function WxGlyph({ code, night = false, size = 18, className = "" }: { code?: number; night?: boolean; size?: number; className?: string }) {
  if (code == null || code <= 2) {
    if (code === 0) return night ? <Moon size={size} strokeWidth={1.6} className={className} /> : <Sun size={size} strokeWidth={1.6} className={className} />;
    return night ? <Cloud size={size} strokeWidth={1.6} className={className} /> : <CloudSun size={size} strokeWidth={1.6} className={className} />;
  }
  if (code === 3) return <Cloud size={size} strokeWidth={1.6} className={className} />;
  if (code === 45 || code === 48) return <CloudFog size={size} strokeWidth={1.6} className={className} />;
  if (code >= 95) return <CloudLightning size={size} strokeWidth={1.6} className={className} />;
  if (code >= 51) return <CloudRain size={size} strokeWidth={1.6} className={className} />;
  return <CloudSun size={size} strokeWidth={1.6} className={className} />;
}

function ShareBar({ a }: { a: Art }) {
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => { setOrigin(window.location.origin); }, []);
  const targetUrl = origin ? `${origin}/noticia/${a.slug ?? a.id}` : a.link;
  const imp = cleanImpact(a.impact);
  const waText = `*${a.headline ?? a.title}*\n\n${imp ? `O que muda no seu bolso: ${imp}\n\n` : ""}Fonte: ${a.source}\n${targetUrl}`;
  const copy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(`${a.headline ?? a.title} — ${targetUrl}`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => {});
  };
  return (
    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
        target="_blank"
        rel="noopener noreferrer"
        title="Compartilhar no WhatsApp"
        className="rounded-sm border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#16A34A] transition-colors hover:border-[#16A34A]"
      >
        WhatsApp
      </a>
      <button onClick={copy} title="Copiar link" className="inline-flex items-center gap-1 rounded-sm border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[11px] text-zinc-600 transition-colors hover:border-zinc-900 hover:text-zinc-900">
        {copied ? <Check size={12} /> : <Copy size={12} />}
        <span>{copied ? "Copiado" : "Copiar"}</span>
      </button>
    </div>
  );
}

/* ---------- Peças visuais ---------- */
function Thumb({ a, className = "" }: { a: Art; className?: string }) {
  const [bad, setBad] = useState(false);
  const s = sectionOf(a.section);
  return (
    <div className={`overflow-hidden bg-zinc-100 ${className}`}>
      {a.image && !bad ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={a.image}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBad(true)}
          onLoad={(e) => {
            const img = e.currentTarget;
            if (!a.image?.startsWith("/themes/") && img.naturalWidth > 0 && img.naturalWidth < 280) setBad(true);
          }}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="grid h-full w-full place-items-center bg-zinc-900 font-mono text-xs font-bold uppercase tracking-widest text-zinc-400 transition-transform duration-300 group-hover:scale-105" aria-hidden>
          <span>{s?.short ?? "ALERTA MUNDO"}</span>
        </div>
      )}
    </div>
  );
}

/** Linha tipográfica única (sem poluição de múltiplas badges) */
function MetaLine({ a }: { a: Art }) {
  const s = sectionOf(a.section);
  return (
    <p className="flex flex-wrap items-center gap-x-2 font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-500">
      <span className="text-zinc-900">{s?.short ?? "NOTÍCIA"}</span>
      <span>·</span>
      <span>{relTime(a.publishedAt)}</span>
      {a.updatedAt && <span className="text-[#FF4500]">· ATUALIZADO {relTime(a.updatedAt)}</span>}
      {a.urgent && <span className="bg-[#FF4500] px-1.5 py-0.5 text-[10px] text-white">URGENTE</span>}
    </p>
  );
}

function Impact({ text, compact = false }: { text: string | null; compact?: boolean }) {
  const imp = cleanImpact(text);
  if (!imp) return null;
  return (
    <div className="border-l-2 border-[#FF4500] bg-[#F4F4F5] px-3 py-2">
      <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF4500]">O que muda no seu bolso</p>
      <p className={`mt-0.5 text-zinc-800 ${compact ? "text-xs leading-relaxed" : "text-sm leading-relaxed"}`}>{imp}</p>
    </div>
  );
}

function Hero({ a, related, onOpen }: { a: Art; related: Art[]; onOpen: (a: Art) => void }) {
  const sum = tidySummary(a.summary);
  return (
    <article onClick={() => onOpen(a)} className="group cursor-pointer rounded-sm border border-zinc-200 bg-white lg:col-span-3">
      <Thumb a={a} className="aspect-video w-full" />
      <div className="space-y-3 p-5">
        <MetaLine a={a} />
        <h3 className="font-display text-2xl font-bold leading-[1.1] tracking-tight text-zinc-900 transition-colors group-hover:text-[#FF4500] md:text-[28px]">{a.headline ?? a.title}</h3>
        {related.length > 0 && (
          <ul className="space-y-1 border-l-2 border-zinc-300 pl-3" onClick={(e) => e.stopPropagation()}>
            {related.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => onOpen(r)} className="text-left text-xs font-semibold text-zinc-700 hover:text-[#FF4500] hover:underline">
                  • {r.headline ?? r.title}
                </button>
              </li>
            ))}
          </ul>
        )}
        {sum && <p className="line-clamp-2 text-sm leading-relaxed text-zinc-600">{sum}</p>}
        <Impact text={a.impact} />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2.5">
          <span className="font-mono text-[11px] text-zinc-500">{a.source}</span>
          <div className="flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <a href={a.link} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 rounded-sm border border-zinc-900 bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-zinc-900 hover:bg-zinc-900 hover:text-white">
              <span>Ler na fonte oficial</span><ArrowUpRight size={12} />
            </a>
            <ShareBar a={a} />
          </div>
        </div>
      </div>
    </article>
  );
}

function SideCard({ a, onOpen }: { a: Art; onOpen: (a: Art) => void }) {
  return (
    <article onClick={() => onOpen(a)} className="group flex cursor-pointer items-center gap-3 rounded-sm border border-zinc-200 bg-white p-3 transition-colors hover:border-zinc-400">
      <Thumb a={a} className="aspect-video w-28 shrink-0 rounded-sm sm:w-32" />
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
        <MetaLine a={a} />
        <h3 className="font-display line-clamp-3 text-sm font-bold leading-[1.15] tracking-tight text-zinc-900 transition-colors group-hover:text-[#FF4500]">{a.headline ?? a.title}</h3>
        <div className="flex items-center justify-between gap-1">
          <span className="truncate font-mono text-[10px] text-zinc-500">{a.source}</span>
          <ShareBar a={a} />
        </div>
      </div>
    </article>
  );
}

/** Feed horizontal limpo (35% foto / 65% texto) sem caixas fechadas */
function FeedRow({ a, onOpen }: { a: Art; onOpen: (a: Art) => void }) {
  const sum = tidySummary(a.summary);
  return (
    <article onClick={() => onOpen(a)} className="group flex cursor-pointer flex-col gap-5 py-6 sm:flex-row sm:items-start">
      <Thumb a={a} className="aspect-video w-full shrink-0 rounded-sm sm:w-[35%]" />
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:w-[65%]">
        <MetaLine a={a} />
        <h3 className="font-display text-lg font-bold leading-[1.15] tracking-tight text-zinc-900 transition-colors group-hover:text-[#FF4500] sm:text-xl">{a.headline ?? a.title}</h3>
        {sum && <p className="line-clamp-2 text-sm leading-relaxed text-zinc-600">{sum}</p>}
        <Impact text={a.impact} compact />
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="font-mono text-[11px] text-zinc-500">{a.source}</span>
          <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <a href={a.link} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 rounded-sm border border-zinc-900 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-900 hover:bg-zinc-900 hover:text-white">
              <span>Ler na fonte oficial</span><ArrowUpRight size={12} />
            </a>
            <button type="button" onClick={() => onOpen(a)} className="rounded-sm border border-[#FF4500] bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#FF4500] hover:bg-[#FF4500] hover:text-white">Resumo &amp; Impacto</button>
            <ShareBar a={a} />
          </div>
        </div>
      </div>
    </article>
  );
}

function Pills({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={o} onClick={() => onChange(o)} className={`rounded-sm border px-2.5 py-1 font-mono text-[11px] font-bold transition-colors ${value === o ? "border-[#0A0A0A] bg-[#0A0A0A] text-white" : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-900 hover:text-zinc-900"}`}>{o}</button>
      ))}
    </div>
  );
}

/* ---------- Modal de Leitura Estilo Editorial ---------- */
function ReaderModal({ a, onClose }: { a: Art; onClose: () => void }) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const max = el.scrollHeight - el.clientHeight;
    setProgress(max > 0 ? Math.min(100, Math.round((el.scrollTop / max) * 100)) : 100);
  };
  const sum = tidySummary(a.summary);

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4">
      <div onClick={(e) => e.stopPropagation()} onScroll={onScroll} className="group relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-sm border border-zinc-900 bg-white">
        <div className="sticky top-0 z-20 h-1 w-full bg-zinc-100">
          <div className="h-full transition-all duration-150" style={{ width: `${Math.max(8, progress)}%`, background: ORANGE }} />
        </div>
        <div className="relative">
          <Thumb a={a} className="aspect-video w-full" />
          <button onClick={onClose} aria-label="Fechar" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-sm bg-[#0A0A0A] text-white hover:bg-[#FF4500]">
            <X size={14} />
          </button>
        </div>
        <div className="space-y-4 p-5 sm:p-6">
          <MetaLine a={a} />
          <h2 className="font-display text-2xl font-bold leading-[1.1] tracking-tight text-zinc-900">{a.headline ?? a.title}</h2>
          <p className="font-mono text-xs text-zinc-500">{when(a.publishedAt)} · <b className="text-zinc-800">{a.source}</b></p>
          {sum && <p className="text-[17px] leading-relaxed text-zinc-700">{sum}</p>}
          <Impact text={a.impact} />
          {a.seoTags && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {a.seoTags.split(",").map((t) => <span key={t} className="border border-zinc-200 bg-[#F4F4F5] px-2 py-0.5 font-mono text-[11px] text-zinc-600">#{t.trim()}</span>)}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4">
            <ShareBar a={a} />
            <a href={a.link} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 rounded-sm bg-[#FF4500] px-4 py-2 font-mono text-xs font-bold text-white transition-colors hover:bg-[#0A0A0A]">
              <span>Ler matéria completa na fonte original</span><ArrowUpRight size={14} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Mercado Financeiro & Ações (Economia) ---------- */
const STOCK_META: { pair: string; name: string; sector: string; impact: string }[] = [
  { pair: "PETR4", name: "Petrobras PN", sector: "Petróleo & Combustíveis", impact: "Reflete expectativas sobre gasolina, diesel e dividendos pagos a investidores." },
  { pair: "VALE3", name: "Vale ON", sector: "Mineração & Exportação", impact: "Ligada à China e ao dólar; ajuda a sustentar a balança comercial brasileira." },
  { pair: "ITUB4", name: "Itaú Unibanco PN", sector: "Bancos & Crédito", impact: "Sensível à taxa Selic, inadimplência e custo dos financiamentos." },
  { pair: "EMBR3", name: "Embraer ON", sector: "Aviação & Indústria", impact: "Forte receita em dólar; reage a encomendas globais e tarifas externas." },
];

function MarketPanel({ quotes, macro }: { quotes: QuoteItem[]; macro: MacroSummary }) {
  const q = (p: string) => quotes.find((x) => x.pair === p);
  const ibov = q("IBOV");
  const usd = q("USD-BRL");
  const eur = q("EUR-BRL");
  return (
    <div className="space-y-4 rounded-sm border border-zinc-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-2">
        <h3 className="font-display text-lg font-bold tracking-tight text-zinc-900">Mercado Financeiro, Câmbio &amp; Ações (B3)</h3>
        <span className="font-mono text-[11px] text-zinc-500">AwesomeAPI · BCB · Yahoo Finance / Brapi</span>
      </div>
      <div className="grid grid-cols-2 gap-px border border-zinc-200 bg-zinc-200 md:grid-cols-5">
        <div className="bg-[#0A0A0A] p-3 text-white">
          <p className="font-mono text-[10px] font-bold uppercase text-zinc-400">Ibovespa</p>
          <p className="font-mono text-xl font-bold">{ibov ? Math.round(ibov.bid).toLocaleString("pt-BR") + " pts" : "—"}</p>
          {ibov && <p className={`font-mono text-xs font-bold ${ibov.pctChange >= 0 ? "text-[#a3e635]" : "text-[#f87171]"}`}>{ibov.pctChange >= 0 ? "+" : ""}{brl(ibov.pctChange)}%</p>}
        </div>
        <div className="bg-white p-3">
          <p className="font-mono text-[10px] font-bold uppercase text-zinc-500">Dólar Comercial</p>
          <p className="font-mono text-xl font-bold text-zinc-900">{usd ? `R$ ${brl(usd.bid, 3)}` : "—"}</p>
          {usd && <p className={`font-mono text-xs font-bold ${usd.pctChange <= 0 ? "text-[#16A34A]" : "text-[#DC2626]"}`}>{usd.pctChange >= 0 ? "+" : ""}{brl(usd.pctChange)}%</p>}
        </div>
        <div className="bg-white p-3">
          <p className="font-mono text-[10px] font-bold uppercase text-zinc-500">Euro Comercial</p>
          <p className="font-mono text-xl font-bold text-zinc-900">{eur ? `R$ ${brl(eur.bid, 3)}` : "—"}</p>
          {eur && <p className={`font-mono text-xs font-bold ${eur.pctChange <= 0 ? "text-[#16A34A]" : "text-[#DC2626]"}`}>{eur.pctChange >= 0 ? "+" : ""}{brl(eur.pctChange)}%</p>}
        </div>
        <div className="bg-white p-3">
          <p className="font-mono text-[10px] font-bold uppercase text-zinc-500">Taxa Selic Meta</p>
          <p className="font-mono text-xl font-bold text-zinc-900">{macro.selic != null ? `${brl(macro.selic)}% a.a.` : "—"}</p>
          <p className="font-mono text-[11px] text-zinc-500">BCB · juro básico</p>
        </div>
        <div className="col-span-2 bg-white p-3 md:col-span-1">
          <p className="font-mono text-[10px] font-bold uppercase text-zinc-500">IPCA (Mês)</p>
          <p className="font-mono text-xl font-bold text-zinc-900">{macro.ipcaGeral != null ? `${brl(macro.ipcaGeral)}%` : "—"}</p>
          <p className="font-mono text-[11px] text-zinc-500">IBGE · inflação oficial</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="flex items-center justify-between rounded-sm border border-zinc-200 bg-[#F4F4F5] p-3">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase text-zinc-500">Conta de Luz · Bandeira ANEEL</p>
            <p className="font-display text-base font-bold text-zinc-900">{macro.bandeira ? macro.bandeira.name : "Verde"} <span className="font-mono text-xs font-normal text-zinc-500">({macro.bandeira?.ref ?? "—"})</span></p>
            <p className="text-[11px] text-zinc-600">{macro.bandeira && macro.bandeira.extra > 0 ? `+R$ ${brl(macro.bandeira.extra)} por 100 kWh` : "Sem cobrança extra por 100 kWh"}</p>
          </div>
          <span className={`h-5 w-5 rounded-sm border border-zinc-300 ${/vermelha/i.test(macro.bandeira?.name ?? "") ? "bg-[#DC2626]" : /amarela/i.test(macro.bandeira?.name ?? "") ? "bg-amber-400" : "bg-[#16A34A]"}`} />
        </div>
        <div className="rounded-sm border border-zinc-200 bg-[#F4F4F5] p-3">
          <p className="font-mono text-[10px] font-bold uppercase text-zinc-500">Salário Mínimo Vigente</p>
          <p className="font-mono text-base font-bold text-zinc-900">{macro.salario ? `R$ ${brl(macro.salario.value)}` : "—"}</p>
          <p className="font-mono text-[11px] text-zinc-500">BCB · ref. {macro.salario?.ref ?? "—"}</p>
        </div>
        <div className="rounded-sm border border-zinc-200 bg-[#F4F4F5] p-3">
          <p className="font-mono text-[10px] font-bold uppercase text-zinc-500">Desocupação (IBGE PNAD)</p>
          <p className="font-mono text-base font-bold text-zinc-900">{macro.desocupacao ? `${brl(macro.desocupacao.value, 1)}%` : "—"}</p>
          <p className="font-mono text-[11px] text-zinc-500">{macro.desocupacao?.ref ?? "—"}</p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {STOCK_META.map((s) => {
          const d = q(s.pair);
          const up = (d?.pctChange ?? 0) >= 0;
          return (
            <div key={s.pair} className="rounded-sm border border-zinc-200 p-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-zinc-900">{s.pair}</span>
                {d && <span className={`px-1.5 py-0.5 font-mono text-[11px] font-bold ${up ? "bg-emerald-50 text-[#16A34A]" : "bg-red-50 text-[#DC2626]"}`}>{up ? "+" : ""}{brl(d.pctChange)}%</span>}
              </div>
              <p className="text-xs font-medium text-zinc-500">{s.name}</p>
              <p className="mt-1 font-mono text-xl font-bold text-zinc-900">{d ? `R$ ${brl(d.bid)}` : "—"}</p>
              <p className="mt-1 text-[11px] leading-snug text-zinc-600">{s.impact}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Painéis de dados ---------- */
const FUELS: [string, string, string][] = [["GASOLINA", "Gasolina", "R$/L"], ["ETANOL", "Etanol", "R$/L"], ["DIESEL", "Diesel", "R$/L"], ["GLP", "Gás de cozinha", "R$/13kg"]];

function FuelPanel({ fuel, uf, onUfChange }: { fuel: Fuel[]; uf: string; onUfChange: (u: string) => void }) {
  const price = (u: string, p: string) => fuel.find((f) => f.uf === u && f.product === p);
  const avg = (p: string) => { const l = fuel.filter((f) => f.product === p); return l.length ? l.reduce((a, b) => a + b.price, 0) / l.length : 0; };
  const week = fuel[0]?.week;
  return (
    <div className="space-y-3 rounded-sm border border-zinc-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold text-zinc-900">Preço médio nas bombas (ANP)</h3>
        <label className="flex items-center gap-2 text-xs font-bold">Estado (27 UFs)
          <select value={uf} onChange={(e) => onUfChange(e.target.value)} className="rounded-sm border border-zinc-300 bg-white px-2 py-1 font-mono text-xs">{STATES.map((s) => <option key={s.uf} value={s.uf}>{s.name} ({s.uf})</option>)}</select></label>
      </div>
      <div className="bg-[#0A0A0A] p-3 text-white">
        <p className="mb-2 font-mono text-xs font-bold text-zinc-300">{STATES.find((s) => s.uf === uf)?.name} · comparado à média nacional</p>
        <div className="grid grid-cols-2 gap-px bg-zinc-800 md:grid-cols-4">
          {FUELS.map(([p, l, u]) => { const x = price(uf, p); const d = x && avg(p) ? (x.price / avg(p) - 1) * 100 : 0; return (
            <div key={p} className="bg-[#0A0A0A] p-3"><p className="font-mono text-[10px] uppercase text-zinc-400">{l}</p>
              <p className="font-mono text-2xl font-bold text-[#FF4500]">{x ? `R$ ${brl(x.price)}` : "—"}</p>
              <p className="font-mono text-[11px] text-zinc-400">{u} · {x ? <span className={d > 0 ? "text-[#f87171]" : "text-[#a3e635]"}>{d > 0 ? "+" : ""}{brl(d, 1)}%</span> : "—"}</p></div>); })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {["SP", "RJ", "MG", "BA"].map((u) => (
          <button key={u} onClick={() => onUfChange(u)} className={`rounded-sm border p-3 text-left transition-colors ${uf === u ? "border-[#FF4500] bg-[#F4F4F5]" : "border-zinc-200 hover:border-zinc-400"}`}>
            <span className="block font-mono text-xs font-bold text-zinc-900">{u} · {STATES.find((s) => s.uf === u)?.name}</span>
            <span className="block font-mono text-xs text-zinc-600">Gasolina <b>R$ {price(u, "GASOLINA") ? brl(price(u, "GASOLINA")!.price) : "—"}</b></span>
            <span className="block font-mono text-xs text-zinc-600">Etanol <b>R$ {price(u, "ETANOL") ? brl(price(u, "ETANOL")!.price) : "—"}</b></span>
            <span className="block font-mono text-xs text-zinc-600">GLP 13kg <b>R$ {price(u, "GLP") ? brl(price(u, "GLP")!.price) : "—"}</b></span>
          </button>))}
      </div>
      <p className="font-mono text-[11px] text-zinc-500">Fonte: ANP — semana {week ?? "—"}{fuel[0]?.isFallback ? " (estimativa)" : ""}.</p>
    </div>
  );
}

const CAPITALS = ["SP", "RJ", "DF", "BA"];
function WeatherPanel({ wx, enso, inmetAlerts, uf, onUfChange }: { wx: Wx[]; enso: Enso; inmetAlerts: InmetAlert[]; uf: string; onUfChange: (u: string) => void }) {
  const cur = wx.find((w) => w.uf === uf);
  return (
    <div className="space-y-3 rounded-sm border border-zinc-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold text-zinc-900">Tempo agora por estado</h3>
        <label className="flex items-center gap-2 text-xs font-bold">Estado
          <select value={uf} onChange={(e) => onUfChange(e.target.value)} className="rounded-sm border border-zinc-300 bg-white px-2 py-1 font-mono text-xs">{STATES.map((s) => <option key={s.uf} value={s.uf}>{s.name} — {s.city}</option>)}</select></label>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="bg-[#0A0A0A] p-4 text-white md:col-span-2">
          {cur ? (<><p className="font-mono text-xs text-zinc-400">{cur.city} · {STATES.find((s) => s.uf === uf)?.name}</p>
            <div className="my-1 flex items-center gap-3">
              <WxGlyph code={cur.code} size={28} className="text-white" />
              <p className="font-mono text-4xl font-bold">{Math.round(cur.temp)}°C</p>
            </div>
            <p className="text-sm text-zinc-300">{weatherLabel(cur.code)} · sensação {Math.round(cur.feels)}° · mín {Math.round(cur.tmin)}° / máx {Math.round(cur.tmax)}°</p>
            <p className="font-mono text-xs text-zinc-400">Chuva {Math.round(cur.rainProb)}% ({cur.precip.toFixed(1)} mm) · Umidade {Math.round(cur.humidity)}% · Vento {Math.round(cur.wind)} km/h</p></>) : <p>Sem dados.</p>}
        </div>
        <div className="rounded-sm border border-zinc-200 bg-[#F4F4F5] p-4 text-sm text-zinc-900">
          <p className="font-mono text-xs font-bold uppercase text-[#FF4500]">Monitor El Niño (NOAA/CPC)</p>
          {enso ? (<><p className="mt-1 font-display text-2xl font-bold">{enso.phase}</p>
            <p className="font-mono text-xs">ONI <b>{enso.oni > 0 ? "+" : ""}{enso.oni} °C</b> · {enso.season}/{enso.year}</p>
            {enso.strength !== "—" && <p className="text-xs">Intensidade: <b>{enso.strength}</b></p>}
            <p className="mt-1 font-mono text-[10px] text-zinc-500">≥ +0,5 El Niño · ≤ −0,5 La Niña</p></>) : <p>Aguardando coleta.</p>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {CAPITALS.map((u) => { const w = wx.find((x) => x.uf === u); return (
          <button key={u} onClick={() => onUfChange(u)} className={`rounded-sm border p-3 text-left transition-colors ${uf === u ? "border-[#FF4500] bg-[#F4F4F5]" : "border-zinc-200 hover:border-zinc-400"}`}>
            <span className="block text-xs font-bold text-zinc-900">{w?.city ?? u}</span>
            {w && <><span className="mt-1 flex items-center gap-1.5 font-mono text-xl font-bold text-zinc-900"><WxGlyph code={w.code} size={14} /> {Math.round(w.temp)}°C</span><span className="block font-mono text-[11px] text-zinc-500">{weatherLabel(w.code)} · {Math.round(w.rainProb)}%</span></>}
          </button>); })}
      </div>
      {inmetAlerts.length > 0 && (
        <div className="border-l-2 border-[#DC2626] bg-[#F4F4F5] p-3">
          <p className="mb-1 font-mono text-xs font-bold uppercase text-[#DC2626]">Alertas Severos INMET Ativos</p>
          <ul className="space-y-1 text-xs text-zinc-800">
            {inmetAlerts.map((al, i) => <li key={i}><a href={al.link} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold hover:text-[#FF4500] hover:underline">• {al.title}</a></li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

function FoodPanel({ food }: { food: Food[] }) {
  const cats = ["Todos", "Carnes", "Grãos", "Cesta Básica", "Inflação"];
  const [cat, setCat] = useState("Todos");
  const rows = FOOD_ITEMS.filter((i) => cat === "Todos" || i.cat === cat).map((i) => ({ ...i, d: food.find((f) => f.code === i.code) })).filter((r) => r.d);
  return (
    <div className="space-y-3 rounded-sm border border-zinc-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold text-zinc-900">Cesta básica, carnes &amp; grãos (IBGE/IPCA)</h3>
        <Pills options={cats} value={cat} onChange={setCat} />
      </div>
      <div className="grid grid-cols-2 gap-px border border-zinc-200 bg-zinc-200 md:grid-cols-3 lg:grid-cols-4">
        {rows.map((r) => { const up = r.d!.monthly > 0; return (
          <div key={r.code} className="bg-white p-3">
            <p className="text-xs font-medium text-zinc-600">{r.label}</p>
            <p className={`font-mono text-xl font-bold ${up ? "text-[#DC2626]" : "text-[#16A34A]"}`}>{up ? "+" : ""}{brl(r.d!.monthly)}%</p>
            <p className="font-mono text-[11px] text-zinc-500">mês{r.d!.year != null ? ` · 12m: ${r.d!.year > 0 ? "+" : ""}${brl(r.d!.year)}%` : ""}</p>
          </div>); })}
        {!rows.length && <p className="col-span-full bg-white p-3 text-sm text-zinc-500">Aguardando coleta do IBGE.</p>}
      </div>
    </div>
  );
}

/* ---------- Card Visual de Previsão do Tempo (Manhã / Tarde / Noite) ---------- */
function WeatherSidebarCard({ wx, uf, onOpenClimate }: { wx: Wx[]; uf: string; onOpenClimate: () => void }) {
  const cur = wx.find((w) => w.uf === uf) ?? wx[0];
  const stName = STATES.find((s) => s.uf === (cur?.uf ?? uf))?.name ?? uf;
  if (!cur) return null;
  const morningTemp = Math.round((cur.tmin + cur.temp) / 2);
  const afternoonTemp = Math.round(cur.tmax);
  const nightTemp = Math.round((cur.tmin + cur.temp + 1) / 2);

  return (
    <div className="rounded-sm border border-zinc-200 bg-white">
      <div className="bg-[#0A0A0A] px-4 py-3 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF4500]">Previsão do Tempo</p>
            <h3 className="font-display text-base font-bold">{cur.city} - {cur.uf}</h3>
          </div>
          <span className="font-mono text-3xl font-bold">{Math.round(cur.temp)}°</span>
        </div>
        <p className="mt-1 font-mono text-[11px] text-zinc-300">
          Chuva: <b>{Math.round(cur.rainProb)}%</b> · {cur.precip.toFixed(1).replace(".", ",")} mm
        </p>
      </div>
      <div className="grid grid-cols-3 divide-x divide-zinc-200 p-3 text-center">
        <div className="flex flex-col items-center">
          <p className="font-mono text-[10px] font-bold uppercase text-zinc-400">Manhã</p>
          <WxGlyph code={cur.code} size={14} className="my-1.5 text-zinc-700" />
          <p className="font-mono text-sm font-bold text-zinc-900">{morningTemp}°</p>
        </div>
        <div className="flex flex-col items-center">
          <p className="font-mono text-[10px] font-bold uppercase text-zinc-400">Tarde</p>
          <WxGlyph code={cur.code} size={14} className="my-1.5 text-[#FF4500]" />
          <p className="font-mono text-sm font-bold text-[#FF4500]">{afternoonTemp}°</p>
        </div>
        <div className="flex flex-col items-center">
          <p className="font-mono text-[10px] font-bold uppercase text-zinc-400">Noite</p>
          <WxGlyph code={cur.code} night size={14} className="my-1.5 text-zinc-600" />
          <p className="font-mono text-sm font-bold text-zinc-700">{nightTemp}°</p>
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-zinc-200 bg-[#F4F4F5] px-4 py-2 font-mono text-[11px]">
        <span className="text-zinc-600">Mín <b>{Math.round(cur.tmin)}°</b> / Máx <b>{Math.round(cur.tmax)}°</b> · {stName}</span>
        <button type="button" onClick={onOpenClimate} className="font-bold text-[#FF4500] hover:underline">Alertas →</button>
      </div>
    </div>
  );
}

/* ---------- Simulador "Quanto Pesa no Meu Bolso" ---------- */
function PocketSimulator({ fuel, food, bandeira, uf, onUfChange, compact = false, onExpand }: { fuel: Fuel[]; food: Food[]; bandeira: { name: string; extra: number; ref: string } | null; uf: string; onUfChange: (u: string) => void; compact?: boolean; onExpand?: () => void }) {
  const [gasSpend, setGasSpend] = useState(400);
  const [foodSpend, setFoodSpend] = useState(1200);

  const gasUf = fuel.find((f) => f.uf === uf && f.product === "GASOLINA")?.price ?? 6.2;
  const gasList = fuel.filter((f) => f.product === "GASOLINA");
  const gasAvg = gasList.length ? gasList.reduce((a, b) => a + b.price, 0) / gasList.length : gasUf;
  const liters = gasUf > 0 ? gasSpend / gasUf : 0;
  const fuelDiff = liters * (gasUf - gasAvg);

  const ipcaDom = food.find((f) => f.code === "7171")?.monthly ?? food.find((f) => f.code === "7170")?.monthly ?? 1.0;
  const ipca12 = food.find((f) => f.code === "7171")?.year ?? food.find((f) => f.code === "7170")?.year ?? 5.0;
  const foodImpactMonth = foodSpend * (ipcaDom / 100);
  const aneelExtra = bandeira?.extra ?? 0;
  const energyImpact = aneelExtra * 2;
  const totalMonth = foodImpactMonth + fuelDiff + energyImpact;

  if (compact) {
    return (
      <div className="rounded-sm border border-zinc-200 bg-white p-4">
        <div className="mb-2 flex items-center justify-between border-b border-zinc-200 pb-2">
          <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-900">Quanto Pesa no Meu Bolso</h3>
          <span className="bg-[#0A0A0A] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">{uf}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <label className="block">
            <span className="font-mono text-[10px] font-bold uppercase text-zinc-500">Combustível (R$)</span>
            <input type="number" min={0} step={50} value={gasSpend} onChange={(e) => setGasSpend(Math.max(0, Number(e.target.value)))} className="mt-0.5 w-full rounded-sm border border-zinc-300 px-2 py-1 font-mono text-xs font-bold" />
          </label>
          <label className="block">
            <span className="font-mono text-[10px] font-bold uppercase text-zinc-500">Mercado (R$)</span>
            <input type="number" min={0} step={100} value={foodSpend} onChange={(e) => setFoodSpend(Math.max(0, Number(e.target.value)))} className="mt-0.5 w-full rounded-sm border border-zinc-300 px-2 py-1 font-mono text-xs font-bold" />
          </label>
        </div>
        <div className="mt-3 bg-[#0A0A0A] p-3 text-white">
          <p className="font-mono text-[10px] uppercase text-zinc-400">Pressão estimada ({uf})</p>
          <p className="font-mono text-lg font-bold" style={{ color: totalMonth > 0 ? "#f87171" : "#a3e635" }}>
            {totalMonth >= 0 ? "+" : "−"} R$ {brl(Math.abs(totalMonth))}/mês
          </p>
          <p className="font-mono text-[10px] text-zinc-400">Mercado: +R$ {brl(foodImpactMonth)} · {Math.round(liters)} L</p>
        </div>
        {onExpand && (
          <button onClick={onExpand} className="mt-2.5 w-full rounded-sm bg-[#FF4500] py-1.5 font-mono text-xs font-bold text-white transition-colors hover:bg-[#0A0A0A]">
            Abrir Simulador Completo →
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-sm border border-zinc-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3">
        <div>
          <h3 className="font-display text-xl font-bold text-zinc-900">Simulador “Quanto Pesa no Meu Bolso”</h3>
          <p className="text-xs text-zinc-500">Preços reais ANP ({uf}), inflação de alimentos IBGE/IPCA e Bandeira ANEEL.</p>
        </div>
        <label className="flex items-center gap-2 text-xs font-bold">Estado
          <select value={uf} onChange={(e) => onUfChange(e.target.value)} className="rounded-sm border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-xs">
            {STATES.map((s) => <option key={s.uf} value={s.uf}>{s.name} ({s.uf})</option>)}
          </select>
        </label>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block rounded-sm border border-zinc-200 bg-[#F4F4F5] p-3">
          <span className="font-mono text-xs font-bold uppercase text-zinc-700">Combustível/mês (R$)</span>
          <input type="number" min={0} step={50} value={gasSpend} onChange={(e) => setGasSpend(Math.max(0, Number(e.target.value)))} className="mt-1.5 w-full rounded-sm border border-zinc-300 bg-white px-3 py-2 font-mono text-lg font-bold text-zinc-900" />
          <span className="mt-1 block font-mono text-[11px] text-zinc-500">~{Math.round(liters)} L/mês em {uf} (R$ {brl(gasUf)}/L vs. Brasil R$ {brl(gasAvg)}/L)</span>
        </label>
        <label className="block rounded-sm border border-zinc-200 bg-[#F4F4F5] p-3">
          <span className="font-mono text-xs font-bold uppercase text-zinc-700">Supermercado/mês (R$)</span>
          <input type="number" min={0} step={100} value={foodSpend} onChange={(e) => setFoodSpend(Math.max(0, Number(e.target.value)))} className="mt-1.5 w-full rounded-sm border border-zinc-300 bg-white px-3 py-2 font-mono text-lg font-bold text-zinc-900" />
          <span className="mt-1 block font-mono text-[11px] text-zinc-500">IPCA Alimentos: {ipcaDom >= 0 ? "+" : ""}{brl(ipcaDom)}% mês · {brl(ipca12)}% 12m</span>
        </label>
      </div>
      <div className="grid gap-px border border-zinc-200 bg-zinc-200 md:grid-cols-4">
        <div className="bg-[#0A0A0A] p-3 text-white">
          <p className="font-mono text-[10px] font-bold uppercase text-zinc-400">Impacto Total</p>
          <p className="font-mono text-2xl font-bold" style={{ color: totalMonth > 0 ? "#f87171" : "#a3e635" }}>{totalMonth >= 0 ? "+" : "−"} R$ {brl(Math.abs(totalMonth))}/mês</p>
          <p className="font-mono text-[11px] text-zinc-400">12m alimentos: +R$ {brl(foodSpend * (ipca12 / 100))}/mês</p>
        </div>
        <div className="bg-white p-3">
          <p className="font-mono text-[10px] font-bold uppercase text-zinc-500">Mercado (IPCA)</p>
          <p className="font-mono text-xl font-bold text-[#DC2626]">{foodImpactMonth >= 0 ? "+" : "−"} R$ {brl(Math.abs(foodImpactMonth))}</p>
          <p className="text-[11px] text-zinc-500">variação mensal</p>
        </div>
        <div className="bg-white p-3">
          <p className="font-mono text-[10px] font-bold uppercase text-zinc-500">Combustível ({uf})</p>
          <p className={`font-mono text-xl font-bold ${fuelDiff > 0 ? "text-[#DC2626]" : "text-[#16A34A]"}`}>{fuelDiff >= 0 ? "+" : "−"} R$ {brl(Math.abs(fuelDiff))}</p>
          <p className="text-[11px] text-zinc-500">vs. média Brasil</p>
        </div>
        <div className="bg-white p-3">
          <p className="font-mono text-[10px] font-bold uppercase text-zinc-500">Luz · {bandeira?.name ?? "Verde"}</p>
          <p className="font-mono text-xl font-bold text-zinc-900">{energyImpact > 0 ? `+R$ ${brl(energyImpact)}` : "R$ 0,00"}</p>
          <p className="text-[11px] text-zinc-500">est. 200 kWh/mês</p>
        </div>
      </div>
    </div>
  );
}

/* ---------- Painel Flutuante Minimizado (Resumo 30s + Top 5) ---------- */
function FloatingBriefing({ briefing, top5, onOpen }: { briefing: Briefing; top5: Art[]; onOpen: (a: Art) => void }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <div className="fixed bottom-3 right-3 z-50 sm:bottom-4 sm:right-4">
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-sm border border-zinc-700 bg-[#0A0A0A] px-3 py-2 font-mono text-[11px] font-bold text-white transition-colors hover:border-[#FF4500] sm:px-4 sm:py-2.5 sm:text-xs"
        >
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF4500]" />
          <span>RESUMO 30s &amp; TOP 5</span>
          <ChevronUp size={14} />
        </button>
      </div>
    );
  }

  return (
    <aside className="fixed bottom-3 right-3 z-50 flex max-h-[80vh] w-[calc(100vw-1.5rem)] max-w-sm flex-col overflow-hidden rounded-sm border border-zinc-900 bg-white sm:bottom-4 sm:right-4">
      <div className="flex items-center justify-between bg-[#0A0A0A] px-4 py-2.5 text-white">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#FF4500]" />
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF4500]">Resumo 30s &amp; Top 5</span>
        </div>
        <button onClick={() => setOpen(false)} title="Minimizar" className="border border-zinc-700 p-1 text-white hover:border-[#FF4500]">
          <ChevronDown size={14} />
        </button>
      </div>
      <div className="space-y-4 overflow-y-auto p-4">
        <div className="bg-[#0A0A0A] p-3 text-white">
          <div className="mb-1.5 flex items-center justify-between">
            <h3 className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF4500]">Resumo Executivo do Dia</h3>
            {briefing.updatedAt && <span className="font-mono text-[10px] text-zinc-400">{briefing.updatedAt}</span>}
          </div>
          <ul className="space-y-1.5 text-xs leading-relaxed text-zinc-200">
            {briefing.bullets.length ? briefing.bullets.map((b, i) => (
              <li key={i} className="flex gap-2"><span className="font-mono font-bold text-[#FF4500]">•</span><span>{b}</span></li>
            )) : <li>Aguardando o boletim do ciclo…</li>}
          </ul>
        </div>

        <div>
          <h3 className="mb-2 border-b border-zinc-200 pb-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-900">Mais Relevantes Hoje</h3>
          <ol className="space-y-2.5">
            {top5.map((a, i) => (
              <li key={a.id} onClick={() => { setOpen(false); onOpen(a); }} className="group flex cursor-pointer items-start gap-2.5">
                <span className="grid h-5 w-5 shrink-0 place-items-center font-mono text-[11px] font-bold text-white" style={{ background: i === 0 ? ORANGE : BLACK }}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-display line-clamp-2 text-xs font-bold leading-snug text-zinc-900 group-hover:text-[#FF4500]">{a.headline ?? a.title}</p>
                  <p className="font-mono text-[10px] text-zinc-500">{sectionOf(a.section)?.short} · {relTime(a.publishedAt)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </aside>
  );
}

const EFFECTS: { key: string; label: string }[] = [
  { key: "ALL", label: "Todos" },
  { key: "SUBIR", label: "Vai Subir" },
  { key: "CAIR", label: "Vai Cair" },
  { key: "GOLPE", label: "Alerta de Golpe" },
  { key: "TRABALHO", label: "Negócios & MEI" },
];

/* ---------- Portal ---------- */
export default function Portal({ arts, fuel, wx, food, enso, briefing, quotes, macro, inmetAlerts }: { arts: Art[]; fuel: Fuel[]; wx: Wx[]; food: Food[]; enso: Enso; briefing: Briefing; quotes: QuoteItem[]; macro: MacroSummary; inmetAlerts: InmetAlert[] }) {
  const [tab, setTab] = useState<"CAPA" | SectionKey>("CAPA");
  const [sub, setSub] = useState("Todos");
  const [effect, setEffect] = useState("ALL");
  const [query, setQuery] = useState("");
  const [modalArt, setModalArt] = useState<Art | null>(null);
  const [uf, setUf] = useState("SP");

  useEffect(() => {
    const saved = localStorage.getItem("uf");
    if (saved) setUf(saved);
    const onUf = (e: Event) => {
      const next = String((e as CustomEvent).detail || "");
      if (next) setUf(next);
    };
    window.addEventListener("am-uf", onUf);
    return () => window.removeEventListener("am-uf", onUf);
  }, []);

  const changeUf = (next: string) => {
    setUf(next);
    localStorage.setItem("uf", next);
    window.dispatchEvent(new CustomEvent("am-uf", { detail: next }));
  };

  useEffect(() => {
    const h = window.location.hash.replace("#", "").toUpperCase();
    if (SECTIONS.some((s) => s.key === h)) setTab(h as SectionKey);
    const sp = new URLSearchParams(window.location.search).get("noticia");
    if (sp) {
      const found = arts.find((a) => a.slug === sp || String(a.id) === sp);
      if (found) setModalArt(found);
    }
    const onSearch = (e: Event) => setQuery(String((e as CustomEvent).detail ?? "").trim());
    window.addEventListener("am-search", onSearch);
    return () => window.removeEventListener("am-search", onSearch);
  }, [arts]);

  const go = (t: "CAPA" | SectionKey) => { setTab(t); setSub("Todos"); history.replaceState(null, "", t === "CAPA" ? "#" : `#${t.toLowerCase()}`); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const filteredArts = useMemo(() => (effect === "ALL" ? arts : arts.filter((a) => a.effectTag === effect)), [arts, effect]);

  const searchResults = useMemo(() => {
    if (!query) return null;
    const nq = query.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return filteredArts.filter((a) => {
      const hay = `${a.headline ?? ""} ${a.title} ${a.summary ?? ""} ${a.impact ?? ""} ${a.sub ?? ""} ${a.continent ?? ""} ${a.source} ${a.seoTags ?? ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      return hay.includes(nq);
    });
  }, [filteredArts, query]);

  const { hero, relatedHero, side, top5, urgentBolso, rest } = useMemo(() => {
    const sorted = [...filteredArts].sort((x, y) => (y.pocketScore - x.pocketScore) || (new Date(y.publishedAt).getTime() - new Date(x.publishedAt).getTime()));
    const hero = sorted.find((a) => a.image) ?? sorted[0];
    const side: Art[] = [];
    const used = new Set<string | null>([hero?.section ?? null]);
    for (const a of sorted) { if (a.id !== hero?.id && side.length < 3 && !used.has(a.section)) { side.push(a); used.add(a.section); } }
    for (const a of sorted) { if (a.id !== hero?.id && side.length < 3 && !side.includes(a)) side.push(a); }
    const taken = new Set([hero?.id, ...side.map((s) => s.id)]);
    const relatedHero = hero ? sorted.filter((a) => a.section === hero.section && !taken.has(a.id)).slice(0, 2) : [];
    for (const r of relatedHero) taken.add(r.id);
    const urgentBolso = [...arts]
      .filter((a) => a.section === "BOLSO" || a.effectTag === "GOLPE" || a.section === "ECONOMIA")
      .sort((x, y) => y.pocketScore - x.pocketScore)
      .slice(0, 3);
    return { hero, relatedHero, side, top5: sorted.slice(0, 5), urgentBolso, rest: filteredArts.filter((a) => !taken.has(a.id)) };
  }, [filteredArts, arts]);

  const cur = SECTIONS.find((s) => s.key === tab);
  const list = cur ? filteredArts.filter((a) => a.section === cur.key && (sub === "Todos" || a.sub === sub)) : [];

  return (
    <>
      {modalArt && <ReaderModal a={modalArt} onClose={() => setModalArt(null)} />}
      <FloatingBriefing briefing={briefing} top5={top5} onOpen={setModalArt} />

      {/* Navegação Editorial Limpa (Zero Emojis) */}
      <nav className="sticky top-0 z-30 border-b border-zinc-200 bg-white">
        <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 lg:justify-between lg:overflow-visible">
          {[{ key: "CAPA" as const, label: "Capa" }, ...SECTIONS.map((s) => ({ key: s.key, label: s.tab }))].map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => go(t.key)}
                className={`shrink-0 whitespace-nowrap border-b-2 px-2 py-3 text-xs font-bold tracking-tight transition-colors ${active ? "border-[#FF4500] text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-900"}`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <div className="border-t border-zinc-200 bg-[#F4F4F5]">
          <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 py-1.5 sm:flex-wrap">
            <span className="mr-1 shrink-0 font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-500">Efeito:</span>
            {EFFECTS.map((ef) => (
              <button
                key={ef.key}
                onClick={() => setEffect(ef.key)}
                className={`shrink-0 whitespace-nowrap rounded-sm border px-2.5 py-0.5 font-mono text-[11px] font-bold transition-colors ${effect === ef.key ? "border-[#0A0A0A] bg-[#0A0A0A] text-white" : "border-zinc-300 bg-white text-zinc-700 hover:border-zinc-900"}`}
              >
                {ef.label}
              </button>
            ))}
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6">
        {searchResults !== null ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
              <p className="font-mono text-sm font-bold text-zinc-900">BUSCA: “{query}” · <span className="text-[#FF4500]">{searchResults.length}</span></p>
              <button onClick={() => { setQuery(""); window.dispatchEvent(new CustomEvent("am-search", { detail: "" })); }} className="font-mono text-xs font-bold text-zinc-600 underline">Limpar</button>
            </div>
            {searchResults.length ? (
              <div className="divide-y divide-zinc-200 border-t border-zinc-200">{searchResults.map((a) => <FeedRow key={a.id} a={a} onOpen={setModalArt} />)}</div>
            ) : <p className="border border-zinc-200 bg-[#F4F4F5] p-6 text-sm text-zinc-600">Nenhuma notícia encontrada.</p>}
          </section>
        ) : tab === "CAPA" ? (
          <>
            {/* Mosaico de Capa (100% largura) */}
            {hero ? (
              <section className="grid gap-4 lg:grid-cols-5">
                <Hero a={hero} related={relatedHero} onOpen={setModalArt} />
                <div className="grid gap-3 lg:col-span-2 lg:grid-rows-3">{side.map((a) => <SideCard key={a.id} a={a} onOpen={setModalArt} />)}</div>
              </section>
            ) : <p className="border border-zinc-200 bg-[#F4F4F5] p-6 text-zinc-600">Nenhuma notícia encontrada para esse filtro.</p>}

            {/* Corpo Principal 70% Feed Horizontal / 30% Coluna de Utilidade */}
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="space-y-10 lg:col-span-8">
                {SECTIONS.map((s) => {
                  const l = rest.filter((a) => a.section === s.key).slice(0, 4);
                  if (!l.length) return null;
                  return (
                    <section key={s.key}>
                      <div className="flex items-center justify-between border-b-2 border-zinc-900 pb-1.5">
                        <h2 className="font-display text-lg font-bold uppercase tracking-tight text-zinc-900">{s.title}</h2>
                        <button onClick={() => go(s.key)} className="font-mono text-xs font-bold text-[#FF4500] hover:underline">VER TUDO →</button>
                      </div>
                      <div className="divide-y divide-zinc-200">{l.map((a) => <FeedRow key={a.id} a={a} onOpen={setModalArt} />)}</div>
                    </section>
                  );
                })}
              </div>

              <aside className="space-y-6 lg:col-span-4">
                <WeatherSidebarCard wx={wx} uf={uf} onOpenClimate={() => go("CLIMA")} />
                <AdSlot position="sidebar" slot="1000000002" />
                <PocketSimulator fuel={fuel} food={food} bandeira={macro.bandeira} uf={uf} onUfChange={changeUf} compact onExpand={() => go("BOLSO")} />

                <div className="rounded-sm border border-zinc-200 bg-white p-4">
                  <h3 className="mb-3 border-b border-zinc-200 pb-2 font-mono text-xs font-bold uppercase tracking-wider text-[#FF4500]">Urgente no Seu Bolso</h3>
                  <div className="space-y-3">
                    {urgentBolso.map((a) => (
                      <div key={a.id} onClick={() => setModalArt(a)} className="group cursor-pointer border-l-2 border-[#FF4500] bg-[#F4F4F5] p-2.5 transition-colors hover:bg-zinc-200/70">
                        <p className="font-mono text-[10px] font-bold uppercase text-zinc-500">{sectionOf(a.section)?.short ?? "Bolso"} · {relTime(a.publishedAt)}</p>
                        <p className="font-display mt-0.5 text-xs font-bold leading-snug text-zinc-900 group-hover:text-[#FF4500]">{a.headline ?? a.title}</p>
                        {cleanImpact(a.impact) && <p className="mt-1 line-clamp-2 text-[11px] text-zinc-600">{cleanImpact(a.impact)}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              </aside>
            </div>
          </>
        ) : cur && (
          <>
            <div className="border-b-2 border-zinc-900 pb-3">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF4500]">Editoria</p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-zinc-900">{cur.title}</h2>
            </div>
            {cur.key === "BOLSO" && <PocketSimulator fuel={fuel} food={food} bandeira={macro.bandeira} uf={uf} onUfChange={changeUf} />}
            {cur.key === "ECONOMIA" && <MarketPanel quotes={quotes} macro={macro} />}
            {cur.key === "COMBUSTIVEL" && <FuelPanel fuel={fuel} uf={uf} onUfChange={changeUf} />}
            {cur.key === "CLIMA" && <WeatherPanel wx={wx} enso={enso} inmetAlerts={inmetAlerts} uf={uf} onUfChange={changeUf} />}
            {cur.key === "ALIMENTOS" && <FoodPanel food={food} />}
            <div className="flex flex-wrap items-center gap-3"><span className="font-mono text-xs font-bold uppercase text-zinc-500">Assunto:</span><Pills options={cur.subs} value={sub} onChange={setSub} /></div>
            {list.length ? (
              <div className="divide-y divide-zinc-200 border-t border-zinc-200">{list.map((a) => <FeedRow key={a.id} a={a} onOpen={setModalArt} />)}</div>
            ) : <p className="border border-zinc-200 bg-[#F4F4F5] p-6 text-sm text-zinc-600">Nenhuma notícia neste assunto nas últimas 96 h.</p>}
          </>
        )}
      </main>
    </>
  );
}
