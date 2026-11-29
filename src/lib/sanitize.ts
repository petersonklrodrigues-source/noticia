import { createHash } from "node:crypto";

const ENT: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—",
  rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", laquo: "«", raquo: "»", bull: "•", middot: "·",
  ordm: "º", ordf: "ª", deg: "°", euro: "€", pound: "£", copy: "©", reg: "®", trade: "™",
  aacute: "á", agrave: "à", acirc: "â", atilde: "ã", auml: "ä",
  eacute: "é", egrave: "è", ecirc: "ê", euml: "ë",
  iacute: "í", igrave: "ì", icirc: "î", iuml: "ï",
  oacute: "ó", ograve: "ò", ocirc: "ô", otilde: "õ", ouml: "ö",
  uacute: "ú", ugrave: "ù", ucirc: "û", uuml: "ü",
  ccedil: "ç", ntilde: "ñ",
  Aacute: "Á", Agrave: "À", Acirc: "Â", Atilde: "Ã", Auml: "Ä",
  Eacute: "É", Egrave: "È", Ecirc: "Ê", Euml: "Ë",
  Iacute: "Í", Igrave: "Ì", Icirc: "Î", Iuml: "Ï",
  Oacute: "Ó", Ograve: "Ò", Ocirc: "Ô", Otilde: "Õ", Ouml: "Ö",
  Uacute: "Ú", Ugrave: "Ù", Ucirc: "Û", Uuml: "Ü",
  Ccedil: "Ç", Ntilde: "Ñ",
};

function decode(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeCp(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => safeCp(parseInt(d, 10)))
    .replace(/&([a-zA-Z]+);/g, (m, n) => ENT[n] ?? ENT[n.toLowerCase()] ?? m);
}
function safeCp(n: number) {
  try { return n > 31 && n < 0x10ffff ? String.fromCodePoint(n) : " "; } catch { return " "; }
}

/** Remove qualquer HTML/script/estilo/atributos residuais e devolve texto puro. */
export function cleanText(input: unknown, max = 600): string {
  let s = String(input ?? "");
  s = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  s = s.replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, " ");
  s = decode(s);
  // segunda passada: feeds com HTML escapado (&lt;p&gt;, &amp;aacute;)
  s = decode(s);
  s = s.replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, " ");
  s = s.replace(/<[^>]*>/g, " ");
  s = s.replace(/\bdata-[a-z0-9-]+=(?:"[^"]*"|'[^']*'|\S+)/gi, " ");
  s = s.replace(/javascript:/gi, "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/[<>]/g, "");
  s = s.replace(/\s+/g, " ").trim();
  return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
}

export function safeUrl(u: unknown): string | null {
  try {
    const url = new URL(String(u ?? "").trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export const BAD_IMG_RE = /(pixel|1x1|spacer|blank|logo|favicon|sprite|avatar|feeds\.feedburner|agora[-_]?no[-_]?g1|placeholder|default[-_]?(og|img|thumb)|sem[-_]?imagem|no[-_]?image|banner[-_]?padrao|\/150x|\/100x|\/200x|w=150|w=200)/i;

export function norm(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function titleHash(title: string): string {
  const n = norm(title).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  return createHash("sha1").update(n).digest("hex");
}
