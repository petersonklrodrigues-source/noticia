import { XMLParser } from "fast-xml-parser";
import { fetchText } from "../http";
import { BAD_IMG_RE, cleanText, safeUrl, titleHash } from "../sanitize";
import { prisma } from "../db";
import type { Feed } from "../sources";

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", textNodeName: "#text", processEntities: true });

const txt = (v: any): string => (v == null ? "" : typeof v === "object" ? String(v["#text"] ?? "") : String(v));
const arr = <T,>(v: T | T[] | undefined): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);

export type RawItem = { title: string; link: string; description: string; publishedAt: Date; image: string | null };

/** Extrai a melhor foto do item: media:content, media:thumbnail, enclosure, <img> na descrição. Só http(s). */
export function extractImage(it: any): string | null {
  const cands: string[] = [];
  const push = (u: any) => { const s = safeUrl(u); if (s && !BAD_IMG_RE.test(s)) cands.push(s.replace(/^http:\/\//, "https://")); };
  for (const m of arr<any>(it["media:content"])) if (!m["@_medium"] || m["@_medium"] === "image" || /image/.test(m["@_type"] ?? "")) push(m["@_url"]);
  for (const g of arr<any>(it["media:group"])) for (const m of arr<any>(g?.["media:content"])) push(m?.["@_url"]);
  for (const m of arr<any>(it["media:thumbnail"])) push(m["@_url"]);
  for (const e of arr<any>(it.enclosure)) if (/image/.test(e["@_type"] ?? "") || /\.(jpe?g|png|webp)(\?|$)/i.test(e["@_url"] ?? "")) push(e["@_url"]);
  const html = `${txt(it.description)} ${txt(it["content:encoded"])} ${txt(it.content)} ${txt(it.summary)}`;
  for (const m of html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) push(m[1]);
  return cands[0] ?? null;
}

export function parseFeed(xml: string): RawItem[] {
  const j = parser.parse(xml);
  const out: RawItem[] = [];
  const items: any[] = j?.rss?.channel?.item ?? j?.feed?.entry ?? j?.["rdf:RDF"]?.item ?? [];
  for (const it of Array.isArray(items) ? items : [items]) {
    if (!it) continue;
    const title = cleanText(txt(it.title), 220);
    let linkRaw = it.link;
    if (Array.isArray(linkRaw)) linkRaw = linkRaw.find((l: any) => l?.["@_rel"] === "alternate") ?? linkRaw[0];
    const link = safeUrl(typeof linkRaw === "object" ? linkRaw?.["@_href"] ?? linkRaw?.["#text"] : linkRaw);
    const description = cleanText(txt(it.description ?? it.summary ?? it.content ?? it["content:encoded"]), 700);
    const d = new Date(txt(it.pubDate ?? it.published ?? it.updated ?? it["dc:date"]));
    if (!title || !link) continue;
    out.push({ title, link, description, publishedAt: isNaN(d.getTime()) ? new Date() : d, image: extractImage(it) });
  }
  return out;
}

export async function ingestFeeds(feeds: Feed[], maxAgeH = 72): Promise<{ added: number; updated: number; seen: number; failed: string[] }> {
  let added = 0, updated = 0, seen = 0;
  const failed: string[] = [];
  const results = await Promise.all(feeds.map(async (f) => ({ f, r: await fetchText(f.url, 15000) })));
  for (const { f, r } of results) {
    if (!r.ok) { failed.push(`${f.name}: ${r.error}`); continue; }
    let items: RawItem[] = [];
    try { items = parseFeed(r.text); } catch { failed.push(`${f.name}: XML inválido`); continue; }
    for (const it of items.slice(0, 30)) {
      if (Date.now() - it.publishedAt.getTime() > maxAgeH * 3600000) continue;
      seen++;
      const hash = titleHash(it.title);
      try {
        await prisma.article.create({
          data: { hash, title: it.title, link: it.link, source: f.name, sourceDomain: f.domain, beat: f.beat, description: it.description, publishedAt: it.publishedAt, image: it.image },
        });
        added++;
      } catch (e: any) {
        if (e?.code === "P2002") {
          const ex = await prisma.article.findUnique({ where: { hash }, select: { id: true, description: true, publishedAt: true, status: true } });
          const newer = ex && it.publishedAt.getTime() > ex.publishedAt.getTime() + 120000;
          const changed = ex && it.description.length > 30 && it.description !== ex.description && it.description.slice(0, 60) !== ex.description.slice(0, 60);
          if (ex && ex.status === "PUBLISHED" && (newer || changed)) {
            await prisma.article.update({
              where: { id: ex.id },
              data: { description: it.description, publishedAt: newer ? it.publishedAt : ex.publishedAt, updatedAt: new Date(), status: "VERIFIED", ...(it.image ? { image: it.image } : {}) },
            });
            updated++;
          }
        } else {
          failed.push(`${f.name}: ${e?.message?.slice(0, 80)}`);
        }
      }
    }
  }
  return { added, updated, seen, failed };
}
