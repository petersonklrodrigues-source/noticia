import { prisma } from "./db";
import { norm } from "./sanitize";

export type Section = "BOLSO" | "GUERRA" | "ECONOMIA" | "TECNOLOGIA" | "ALIMENTOS" | "COMBUSTIVEL" | "CLIMA";

/* ---------- Filtro anti-ruído ("zero lixo") ---------- */
const NOISE_HARD = /\b(mega[- ]?sena|lotofacil|lotomania|quina|dupla sena|timemania|loteria|loterias|sorteio da|bbb\d*|big brother|novela|novelas|famoso|famosos|famosa|celebridade|celebridades|fofoca|zoologico|zoo|cachorro|cachorros|gatinho|gatinhos|cadela|filhote de|horoscopo|signos?|reality show|cantor|cantora|sertanejo|funk|ator|atriz|atores|filme|streaming|netflix|oscar|grammy|futebol|brasileirao|libertadores|campeonato|flamengo|corinthians|palmeiras|santos fc|sao paulo fc|jogador|jogadores|goleiro|tenis|formula 1|nba|olimpiadas|receita de|dieta|emagrecer|astrologia|casamento de|namoro|affair|influenciador|influenciadora|tiktok|ufo|ets?|intestino|colesterol|cancer|diabetes|obesidade|sintomas|vitamina|beneficios do|sonambulismo|pele|cabelo|playstation|xbox|nintendo|steam|gameplay|fortnite|minecraft|gta|elden ring|valorant|league of legends|unboxing|ficha tecnica|cupom de desconto|black friday|menor preco|oferta relampago|promocao de)\b/;
const NOISE_CRIME = /\b(assassin\w*|homicid\w*|esfaque\w*|feminicid\w*|estupr\w*|latrocin\w*|chacina|tiroteio|atropel\w*|acidente de transito|preso em|presa em|presos em|policia civil|policia militar|sequestro relampago|roubo a|furto de)\b/;

export function isNoise(title: string, desc = ""): string | null {
  const n = norm(`${title}. ${desc}`);
  if (NOISE_HARD.test(n)) return "entretenimento/loteria/esporte/bichos (ruído)";
  if (NOISE_CRIME.test(norm(title))) return "crime local sem impacto econômico";
  return null;
}

/* ---------- Classificação por editoria ---------- */
type Term = string | [string, number]; // [termo, peso]; peso 0.5 = fraco
const GUERRA_STRONG: string[] = [
  "guerra", "conflito armado", "bombardeio", "missil", "misseis", "ofensiva", "cessar-fogo", "cessar fogo", "invasao", "tropas", "hamas", "hezbollah", "gaza", "ucrania", "otan",
  "houthis", "ataque aereo", "ataques aereos", "drone", "drones", "refens", "armas nucleares", "programa nuclear", "forcas armadas", "acordo de paz", "negociacoes de paz", "geopolitic",
  "sancao", "sancoes", "diplomacia", "diplomatic", "embaixador", "conselho de seguranca", "onu", "cupula", "zelensky", "putin", "netanyahu", "kremlin", "coreia do norte", "militar", "militares", "exercito", "front", "campo de batalha", "separatistas", "golpe de estado",
];
const GUERRA_WEAK: string[] = ["israel", "russia", "ira", "irã", "china", "taiwan", "venezuela", "estados unidos", "eua", "uniao europeia", "oriente medio", "siria", "libano", "iemen", "sudao", "iraque"];

const KW: Record<Exclude<Section, "GUERRA">, Term[]> = {
  BOLSO: ["pix", "inss", "fgts", "imposto de renda", "irpf", "mei", "microempreendedor", "direito do consumidor", "procon", "conta de luz", "bandeira tarifaria", "energia eletrica", "salario minimo", "13o salario", "decimo terceiro", "aposentadoria", "bolsa familia", "isencao", "reembolso", "cartao de credito", "financiamento", "aluguel", "iptu", "ipva", "parcelamento", "desenrola", "auxilio", "beneficio", "consumidor", "golpe do pix", "golpe bancario"],
  ECONOMIA: ["dolar", "cambio", "juros", "selic", "copom", "inflacao", "ipca", "pib", "tarifa", "tarifas", "tarifaco", "taxacao", "taxar", "imposto", "impostos", "reforma tributaria", "bolsa", "ibovespa", "b3", "acoes", "acao", "petr4", "vale3", "itub4", "embraer", "dividendos", "lucro", "banco central", "orcamento", "fiscal", "salario", "desemprego", "emprego", "divida", "guerra comercial", "embargo", "economia", "mercado financeiro", "investimento", "investimentos", ["preco", 0.5], ["precos", 0.5], ["lei", 0.5]],
  ALIMENTOS: ["carne", "carnes", "boi", "bovino", "bovina", "pecuaria", "frango", "suino", "suinos", "ovo", "ovos", "arroz", "feijao", "soja", "milho", "trigo", "cafe", "leite", "pao", "cesta basica", "alimentos", "alimentacao", "agro", "agronegocio", "safra", "hortifruti", "tomate", "batata", "acucar", "oleo de soja", "fertilizante", "fertilizantes", "supermercado", "lavoura", "gado", "commodities"],
  COMBUSTIVEL: ["gasolina", "etanol", "diesel", "combustivel", "combustiveis", "petrobras", "petroleo", "opep", "gas de cozinha", "glp", "botijao", "refinaria", "barril", "brent", "postos de combustivel"],
  CLIMA: ["el nino", "la nina", "chuva", "chuvas", "seca", "estiagem", "onda de calor", "frente fria", "geada", "enchente", "enchentes", "ciclone", "tempestade", "clima", "inundacao", "inundacoes", "temporal", "previsao do tempo", "queimada", "queimadas", "massa de ar", "inmet", "noaa"],
  TECNOLOGIA: ["inteligencia artificial", "ia", "chatgpt", "openai", "gemini", "claude", "llm", "nvidia", "microsoft", "google", "apple", "meta", "amazon", "big tech", "big techs", "ciberseguranca", "golpe", "golpes", "vazamento", "hacker", "ransomware", "phishing", "fraude digital", "automacao", "demissao", "layoff", "startup", "semicondutores", "chips", "tecnologia", "algoritmo", "deepfake", "whatsapp", "nuvem", "robotica"],
};
const PRIORITY: Section[] = ["GUERRA", "BOLSO", "COMBUSTIVEL", "ALIMENTOS", "CLIMA", "TECNOLOGIA", "ECONOMIA"];

const hit = (n: string, k: string) => (k.includes(" ") || k.includes("-") ? n.includes(k) : new RegExp(`\\b${k}\\b`).test(n));

function scoreTerms(title: string, desc: string, terms: Term[]): number {
  let s = 0;
  for (const t of terms) {
    const [k, w] = typeof t === "string" ? [t, 1] : t;
    const nk = norm(k);
    s += w * ((hit(title, nk) ? 2 : 0) + (hit(desc, nk) ? 1 : 0));
  }
  return s;
}

export function classify(title: string, desc: string): { section: Section; score: number } | null {
  const t = norm(title), d = norm(desc);
  // Cibersegurança, vazamento de dados e senhas (ex: 1Password) vão obrigatoriamente para TECNOLOGIA, nunca para GUERRA
  const cyber = /(1password|gerenciador de senhas|vazamento de dados|vazamento|senhas|ciberseguranca|ransomware|phishing|malware|brecha de seguranca|hacker|hackers)/;
  const armed = /(missil|misseis|bombardeio|tropas|exercito|cessar-fogo|gaza|ucrania|hamas|hezbollah)/;
  if (cyber.test(`${t} ${d}`) && !armed.test(`${t} ${d}`)) {
    return { section: "TECNOLOGIA", score: 5 };
  }
  const best: { section: Section; score: number }[] = [];
  // Guerra: exige ao menos 1 termo forte real (sem "guerra comercial/fiscal/de preços")
  const clean = (x: string) => x.replace(/guerra (comercial|fiscal|de precos|cambial|tarifaria|entre (o )?(senado|congresso|stf|supremo|poderes)|politica|cultural|de narrativas|a deus|fria)|(segunda|2a|2ª|primeira|1a) guerra( mundial)?|guerra mundial/g, " ");
  const tc = clean(t), dc = clean(d);
  const strong = scoreTerms(tc, dc, GUERRA_STRONG);
  if (strong >= 2) best.push({ section: "GUERRA", score: strong + scoreTerms(tc, dc, GUERRA_WEAK.map((k) => [k, 0.5] as Term)) });
  for (const s of PRIORITY) {
    if (s === "GUERRA") continue;
    const score = scoreTerms(t, d, KW[s as Exclude<Section, "GUERRA">]);
    if (score >= 2) best.push({ section: s, score });
  }
  if (!best.length) return null;
  best.sort((a, b) => b.score - a.score || PRIORITY.indexOf(a.section) - PRIORITY.indexOf(b.section));
  // Tarifas/sanções comerciais sobre commodities ou dólar ficam em Economia; guerra só vence se tiver score >= concorrente
  return best[0];
}

/* ---------- Continente / sub-assunto ---------- */
const CONTINENTS: [string, string[]][] = [
  ["Oriente Médio", ["israel", "gaza", "ira", "hamas", "libano", "siria", "iemen", "oriente medio", "arabia saudita", "houthis", "teera", "hezbollah", "catar", "iraque", "netanyahu"]],
  ["Europa", ["ucrania", "russia", "europa", "otan", "uniao europeia", "alemanha", "franca", "reino unido", "londres", "kiev", "moscou", "italia", "espanha", "polonia", "putin", "zelensky", "kremlin", "belarus", "bielorrussia"]],
  ["Ásia", ["china", "taiwan", "japao", "india", "coreia", "paquistao", "pequim", "xi jinping", "asia", "afeganistao", "mianmar", "filipinas"]],
  ["África", ["sudao", "africa", "congo", "etiopia", "nigeria", "mali", "sahel", "somalia", "egito", "libia"]],
  ["Américas", ["venezuela", "estados unidos", "eua", "trump", "mexico", "argentina", "canada", "colombia", "haiti", "cuba", "panama", "milei", "maduro", "casa branca", "chile", "peru", "bolivia"]],
  ["Oceania", ["australia", "nova zelandia", "oceania"]],
];

export function continentOf(text: string): string {
  const n = norm(text);
  for (const [c, ks] of CONTINENTS) if (ks.some((k) => hit(n, norm(k)))) return c;
  return /\b(brasil|lula|brasilia|congresso|stf)\b/.test(n) ? "Brasil" : "Global";
}

export function subOf(section: Section, text: string, continent: string): string {
  const n = norm(text);
  const has = (re: RegExp) => re.test(n);
  switch (section) {
    case "GUERRA": return ["Oriente Médio", "Europa", "Ásia", "Américas", "África"].includes(continent) ? continent : "Outros";
    case "ECONOMIA":
      if (has(/\b(dolar|cambio|euro)\b/)) return "Dólar & Câmbio";
      if (has(/\b(juros|selic|copom|inflacao|ipca)\b/)) return "Juros & Inflação";
      if (has(/(tarifa|tarifaco|taxac|taxar|sancao|sancoes|embargo|guerra comercial|exporta)/)) return "Taxações & Comércio";
      if (has(/\b(imposto|impostos|lei|reforma|fiscal|orcamento|irpf)\b/)) return "Impostos & Leis";
      return "Mercado & Emprego";
    case "ALIMENTOS":
      if (has(/\b(carne|carnes|boi|bovin\w*|pecuaria|frango|suino|suinos|ovo|ovos|gado)\b/)) return "Carnes";
      if (has(/\b(soja|milho|trigo|cafe|arroz|feijao|safra|lavoura|fertilizante\w*|commodities)\b/)) return "Grãos";
      if (has(/\b(inflacao|ipca|precos?)\b/)) return "Inflação";
      return "Cesta Básica";
    case "COMBUSTIVEL":
      if (has(/(gas de cozinha|glp|botijao)/)) return "Gás de Cozinha";
      if (has(/\bdiesel\b/)) return "Diesel";
      if (has(/\betanol\b/)) return "Etanol";
      if (has(/\bgasolina\b/)) return "Gasolina";
      return "Petróleo";
    case "CLIMA":
      if (has(/(el nino|la nina)/)) return "El Niño / La Niña";
      if (has(/(calor|seca|estiagem|queimada)/)) return "Calor & Seca";
      if (has(/(frio|geada|massa de ar)/)) return "Frio";
      return "Chuvas";
    case "BOLSO":
      if (has(/\b(pix|banco|cartao|financiamento|desenrola|golpe)\b/)) return "Pix & Bancos";
      if (has(/\b(imposto|irpf|inss|fgts|aposentadoria|direito|procon|isencao|iptu|ipva)\b/)) return "Impostos & Direitos";
      if (has(/\b(mei|trabalho|salario|13o|decimo terceiro|emprego)\b/)) return "MEI & Trabalho";
      return "Conta de Luz & Gás";
    case "TECNOLOGIA":
      if (has(/\b(golpe|golpes|fraude|phishing|hacker|ransomware|vazamento|ciberseguranca|deepfake|pix)\b/)) return "Segurança & Golpes Digitais";
      if (has(/(inteligencia artificial|\bia\b|chatgpt|openai|gemini|claude|llm|algoritmo)/)) return "Inteligência Artificial";
      if (has(/(nvidia|microsoft|google|apple|meta|amazon|big tech|acoes|semicondutores|chips)/)) return "Big Techs & Mercado";
      return "Trabalho & Negócios";
  }
}

export type EffectTag = "SUBIR" | "CAIR" | "GOLPE" | "TRABALHO";

/** Classifica o efeito prático da notícia na vida e nas contas do brasileiro. */
export function effectOf(text: string, section: Section): EffectTag | null {
  const n = norm(text);
  if (/(golpe|golpes|fraude|phishing|hacker|ransomware|vazamento|deepfake|falso boleto|clonagem|alerta de seguranca)/.test(n)) return "GOLPE";
  if (/(mei|microempreendedor|emprego|vagas|salario|trabalho|demissao|layoff|carreira|negocios|pequena empresa|autonomo|fgts|inss|aposentadoria)/.test(n)) return "TRABALHO";
  if (/(sobe|subir|alta|dispara|encarece|aumento|aumenta|recorde|pressao|inflacao|tarifaco|taxacao|imposto|mais caro|reajuste para cima)/.test(n)) return "SUBIR";
  if (/(cai|cair|queda|recua|despenca|barateia|desconto|isencao|reducao|alivio|mais barato|corte de)/.test(n)) return "CAIR";
  if (section === "GUERRA" || section === "COMBUSTIVEL") return "SUBIR";
  if (section === "BOLSO") return "TRABALHO";
  return null;
}

export function severityOf(text: string, section: Section): number {
  const n = norm(text);
  let s = 0;
  if (/(bombardeio|invasao|missil|misseis|morto|mortos|explosao|ofensiva|escalada|armas nucleares)/.test(n)) s += 2;
  if (/(sancao|sancoes|tarifaco|taxacao|embargo|guerra comercial)/.test(n)) s += 2;
  if (/(dispara|despenca|recorde|colapso|crise|emergencia|alerta|urgente)/.test(n)) s += 1;
  if (section === "GUERRA") s += 1;
  return Math.min(3, s);
}

/** Título limpo: sem prefixos robóticos; a tag (chapéu) é exibida pela interface. */
export function ownHeadline(title: string, _section?: Section, _continent?: string): string {
  let t = title.replace(/\s+[-|–—]\s+[^-|–—]{2,30}$/, "").replace(/^\s*(urgente|plantão|plantao|ao vivo)\s*[:\-–]\s*/i, "").trim();
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return t.slice(0, 190);
}

export function ownSummary(desc: string, title: string): string {
  let base = (desc && desc.length > 40 ? desc : title)
    .replace(/\s*(Leia mais|Saiba mais|Veja tamb[eé]m|Foto:|Crédito:|Imagem:).*$/i, "")
    .replace(/\s+[-|–—]\s+(G1|CNN Brasil|BBC|InfoMoney|Agência Brasil|DW Brasil|Tecnoblog|Canaltech|Olhar Digital).*$/i, "")
    .trim();
  const sentences = base.match(/[^.!?]+[.!?]+/g) ?? [base];
  let out = sentences.slice(0, 2).join(" ").trim();
  if (out.length > 320) out = out.slice(0, 317).trimEnd() + "…";
  return out;
}

export type Ctx = { usd?: number; gasoline?: number; selic?: number; phase?: string };

export async function loadCtx(): Promise<Ctx> {
  const [usd, selic, enso, gas] = await Promise.all([
    prisma.quote.findUnique({ where: { pair: "USD-BRL" } }),
    prisma.macro.findUnique({ where: { key: "selic" } }),
    prisma.enso.findUnique({ where: { id: 1 } }),
    prisma.fuelPrice.aggregate({ where: { product: "GASOLINA" }, _avg: { price: true } }),
  ]);
  return { usd: usd?.bid, selic: selic?.value, phase: enso?.phase, gasoline: gas._avg.price ?? undefined };
}

const fmt = (n?: number) => (n == null ? "—" : n.toFixed(2).replace(".", ","));

export function impactBox(text: string, section: Section, ctx: Ctx): string {
  const n = norm(text);
  const parts: string[] = [];
  if (/petroleo|opep|barril|refinaria|petrobras|diesel|gasolina|combustiv/.test(n))
    parts.push(`Petróleo e combustíveis mais caros pressionam o preço na bomba${ctx.gasoline ? ` (média nacional da gasolina: R$ ${fmt(ctx.gasoline)})` : ""} e o frete, que chega ao supermercado.`);
  if (/gas de cozinha|glp|botijao/.test(n)) parts.push("O botijão de gás pesa mais no orçamento das famílias de menor renda; reajustes aparecem rápido no preço final.");
  if (/dolar|cambio|real desvaloriz/.test(n))
    parts.push(`Dólar em alta encarece importados, eletrônicos, viagens e insumos${ctx.usd ? `; hoje o dólar comercial está em R$ ${fmt(ctx.usd)}` : ""}.`);
  if (/juros|selic|copom|credito|financiamento/.test(n))
    parts.push(`Juros altos encarecem financiamento, cartão e crédito${ctx.selic ? ` (Selic meta em ${fmt(ctx.selic)}% a.a.)` : ""}, mas elevam o rendimento da renda fixa.`);
  if (/soja|milho|trigo|cafe|carne|boi|arroz|feijao|leite|ovo|frango|alimento|cesta basica|safra|fertilizante/.test(n))
    parts.push("Mudanças em grãos e carnes costumam chegar ao prato em semanas: atenção a pão, café, carnes, arroz e feijão no mercado.");
  if (/energia|conta de luz|bandeira/.test(n)) parts.push("Energia mais cara aparece direto na conta de luz e indiretamente nos preços de bens e serviços.");
  if (/el nino|la nina|seca|estiagem|chuva|geada|onda de calor/.test(n))
    parts.push(`Eventos climáticos afetam safra, reservatórios e preços de alimentos e energia${ctx.phase && ctx.phase !== "Neutro" ? ` (Pacífico em fase ${ctx.phase})` : ""}.`);
  if (/imposto|reforma tributaria|icms|imposto de renda/.test(n)) parts.push("Mudanças em impostos e leis podem alterar preços finais, salário líquido e o que você paga em serviços.");
  if (/sancao|sancoes|tarifa|tarifaco|taxacao|embargo|guerra comercial/.test(n))
    parts.push("Tarifas e sanções mexem com exportações brasileiras (soja, carnes, aço, café) e com o câmbio, afetando empregos no setor e preços de importados.");
  if (section === "TECNOLOGIA") {
    if (/1password|senha|senhas|vazamento|golpe|fraude|phishing|hacker|ransomware|deepfake|pix|ciberseguranca/.test(n))
      parts.push("Troque senhas repetidas, ative a verificação em duas etapas e desconfie de links ou boletos enviados após vazamentos.");
    else if (/inteligencia artificial|\bia\b|chatgpt|gemini|claude|automacao/.test(n))
      parts.push("Novas ferramentas de IA gratuitas e automações mudam rotinas de trabalho e podem aumentar produtividade e renda.");
  }
  if (section === "GUERRA" && !parts.length && /(petroleo|trigo|fertilizante|frete|canal de suez|mar vermelho|exporta|dolar)/.test(n))
    parts.push(`Conflitos nessa rota afetam petróleo, frete e insumos agrícolas${ctx.usd ? ` (dólar hoje: R$ ${fmt(ctx.usd)})` : ""}.`);
  return parts.slice(0, 2).join(" ");
}

export function isHardUrgent(title: string): boolean {
  return /^(urgente|plant[aã]o)|\burgente\b|ao vivo/i.test(title);
}
