import * as XLSX from "xlsx";
import { fetchText } from "../http";
import { norm } from "../sanitize";
import { STATES } from "../states";

const PAGE = "https://www.gov.br/anp/pt-br/assuntos/precos-e-defesa-da-concorrencia/precos/levantamento-de-precos-de-combustiveis-ultimas-semanas-pesquisadas";

export type FuelRow = { uf: string; product: "GASOLINA" | "ETANOL" | "DIESEL" | "GLP"; price: number };
export type FuelResult = { rows: FuelRow[]; week: string; file: string } | { error: string };

export async function findLatestFileUrl(): Promise<string | null> {
  const r = await fetchText(PAGE, 25000);
  if (!r.ok) return null;
  const links = [...r.text.matchAll(/href="([^"]*resumo_semanal_lpc[^"]*\.xlsx)"/gi)].map((m) => m[1]);
  return links[0] ? new URL(links[0], PAGE).toString() : null;
}

export async function fetchAnp(): Promise<FuelResult> {
  const url = await findLatestFileUrl();
  if (!url) return { error: "arquivo semanal da ANP não localizado" };
  let buf: Buffer;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "AlertaMundoBot/1.0" }, signal: AbortSignal.timeout(60000) });
    if (!res.ok) return { error: `download HTTP ${res.status}` };
    buf = Buffer.from(await res.arrayBuffer());
  } catch (e: any) {
    return { error: `download: ${e?.message}` };
  }
  try {
    const wb = XLSX.read(buf, { type: "buffer" });
    const byName = new Map(STATES.map((s) => [norm(s.name).replace(/[^a-z ]/g, "").trim(), s.uf]));
    const rows: FuelRow[] = [];
    for (const sn of wb.SheetNames) {
      const data = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[sn], { header: 1, raw: true, defval: null });
      const hi = data.findIndex((r) => r.some((c) => typeof c === "string" && norm(c).includes("produto")) && r.some((c) => typeof c === "string" && norm(c).startsWith("estado")));
      if (hi < 0) continue;
      const h = data[hi].map((c) => (typeof c === "string" ? norm(c) : ""));
      const iUf = h.findIndex((c) => c.startsWith("estado"));
      const iProd = h.findIndex((c) => c.includes("produto"));
      const iPrice = h.findIndex((c) => c.includes("preco medio revenda") || c.includes("preco medio"));
      if (iPrice < 0) continue;
      // semana mais recente = última data inicial
      const iDate = h.findIndex((c) => c.includes("data inicial"));
      const body = data.slice(hi + 1).filter((r) => r[iUf] && r[iProd] && typeof r[iPrice] === "number");
      if (!body.length) continue;
      const toStr = (v: any) => (v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === "number" ? new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10) : String(v ?? ""));
      const latest = iDate >= 0 ? body.map((r) => toStr(r[iDate])).sort().pop() : "";
      for (const r of body) {
        if (iDate >= 0 && toStr(r[iDate]) !== latest) continue;
        const uf = byName.get(norm(String(r[iUf])).replace(/[^a-z ]/g, "").trim());
        const p = norm(String(r[iProd]));
        const product = /\bglp\b/.test(p) ? "GLP" : p.includes("gasolina comum") || p === "gasolina" ? "GASOLINA" : p.includes("etanol") ? "ETANOL" : p.includes("diesel") && !p.includes("s10") ? "DIESEL" : p.includes("diesel s10") ? "DIESEL" : null;
        if (!uf || !product) continue;
        // prefere "óleo diesel" comum; se S10 vier depois, só sobrescreve se não existir
        const exists = rows.find((x) => x.uf === uf && x.product === product);
        if (exists && product === "DIESEL" && !p.includes("s10")) exists.price = r[iPrice];
        else if (!exists) rows.push({ uf, product, price: r[iPrice] });
      }
      if (rows.length) return { rows, week: latest || url.split("/").pop()!, file: url };
    }
    return { error: "planilha sem estrutura reconhecida" };
  } catch (e: any) {
    return { error: `parse: ${e?.message}` };
  }
}

/** Fallback inteligente: última média nacional conhecida aplicada quando nunca houve coleta (marcado como estimativa). */
export const FALLBACK_NATIONAL: Record<string, number> = { GASOLINA: 6.2, ETANOL: 4.3, DIESEL: 6.1, GLP: 105 };
