import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "../../../lib/db";
import { sectionOf } from "../../../lib/sections";
import TopBar from "../../../components/TopBar";
import AdSlot from "../../../components/AdSlot";
import OfflineScreen from "../../../components/OfflineScreen";
import { isSiteOnline } from "../../../lib/site-switch";

export const dynamic = "force-dynamic";

async function findArticle(slugOrId: string) {
  const num = Number(slugOrId);
  return prisma.article.findFirst({
    where: {
      status: "PUBLISHED",
      OR: [{ slug: slugOrId }, ...(Number.isInteger(num) ? [{ id: num }] : [])],
    },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const a = await findArticle(slug);
  if (!a) return { title: "Notícia não encontrada — Alerta Mundo" };
  const title = `${a.headline ?? a.title} — Alerta Mundo`;
  const description = a.seoDesc ?? a.summary ?? a.title;
  const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const imgUrl = a.image ? (a.image.startsWith("http") ? a.image : `${base}${a.image}`) : undefined;
  return {
    title,
    description,
    keywords: a.seoTags ?? undefined,
    alternates: { canonical: `${base}/noticia/${a.slug ?? a.id}` },
    openGraph: {
      type: "article",
      title,
      description,
      publishedTime: a.publishedAt.toISOString(),
      modifiedTime: (a.updatedAt ?? a.publishedAt).toISOString(),
      ...(imgUrl ? { images: [{ url: imgUrl }] } : {}),
    },
    twitter: { card: "summary_large_image", title, description, ...(imgUrl ? { images: [imgUrl] } : {}) },
  };
}

export default async function NoticiaPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!(await isSiteOnline())) return <OfflineScreen />;
  const { slug } = await params;
  const a = await findArticle(slug);
  if (!a) notFound();

  const related = await prisma.article.findMany({
    where: { status: "PUBLISHED", section: a.section, id: { not: a.id } },
    orderBy: { publishedAt: "desc" },
    take: 4,
  });

  const sec = sectionOf(a.section);
  const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const pageUrl = `${base}/noticia/${a.slug ?? a.id}`;
  const imgUrl = a.image ? (a.image.startsWith("http") ? a.image : `${base}${a.image}`) : undefined;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: a.headline ?? a.title,
    description: a.seoDesc ?? a.summary ?? a.title,
    datePublished: a.publishedAt.toISOString(),
    dateModified: (a.updatedAt ?? a.publishedAt).toISOString(),
    mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl },
    ...(imgUrl ? { image: [imgUrl] } : {}),
    author: { "@type": "Organization", name: a.source },
    publisher: { "@type": "Organization", name: "Alerta Mundo" },
  };

  const waText = `*${a.headline ?? a.title}*\n\n${a.impact ? `O que muda no seu bolso: ${a.impact}\n\n` : ""}Leia: ${pageUrl}`;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <TopBar />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-3 font-mono text-xs">
          <Link href="/" className="font-bold text-zinc-600 hover:text-[#FF4500]">← Voltar para a Capa</Link>
          <span className="font-bold uppercase text-[#FF4500]">{sec?.short ?? "Notícia"}</span>
        </div>

        <article className="space-y-5">
          <h1 className="font-display text-3xl font-bold leading-[1.1] tracking-tight text-zinc-900 md:text-4xl">{a.headline ?? a.title}</h1>
          <p className="font-mono text-xs text-zinc-500">
            Publicado em {a.publishedAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} · Fonte original: <b className="text-zinc-900">{a.source}</b>
            {a.updatedAt && <span className="ml-2 bg-[#FF4500] px-1.5 py-0.5 text-[10px] font-bold text-white">ATUALIZADO</span>}
          </p>

          {a.image && (
            <div className="aspect-video w-full overflow-hidden rounded-sm border border-zinc-200 bg-zinc-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.image} alt={a.headline ?? a.title} className="h-full w-full object-cover" />
            </div>
          )}

          {a.summary && <p className="text-lg leading-relaxed text-zinc-700">{a.summary}</p>}

          {a.impact && (
            <div className="border-l-2 border-[#FF4500] bg-[#F4F4F5] p-4">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF4500]">O que muda no seu bolso</p>
              <p className="mt-1 text-base leading-relaxed text-zinc-900">{a.impact}</p>
            </div>
          )}

          <AdSlot position="in-article" slot="1000000001" />

          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-zinc-200 py-4">
            <a href={`https://wa.me/?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener noreferrer" className="rounded-sm border border-[#16A34A] px-3 py-1.5 font-mono text-xs font-bold text-[#16A34A] hover:bg-[#16A34A] hover:text-white">
              Compartilhar no WhatsApp
            </a>
            <a href={a.link} target="_blank" rel="noopener noreferrer nofollow" className="rounded-sm bg-[#FF4500] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#0A0A0A]">
              Ler matéria completa em {a.source} ↗
            </a>
          </div>

          {a.seoTags && (
            <div className="flex flex-wrap gap-1.5">
              {a.seoTags.split(",").map((t) => (
                <span key={t} className="border border-zinc-200 bg-[#F4F4F5] px-2 py-0.5 font-mono text-[11px] text-zinc-600">#{t.trim()}</span>
              ))}
            </div>
          )}
        </article>

        {related.length > 0 && (
          <section className="space-y-3 border-t-2 border-zinc-900 pt-5">
            <h2 className="font-display text-lg font-bold uppercase tracking-tight text-zinc-900">Mais em {sec?.short ?? "Notícias"}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {related.map((r) => (
                <Link key={r.id} href={`/noticia/${r.slug ?? r.id}`} className="block rounded-sm border border-zinc-200 p-3 hover:border-[#FF4500]">
                  <p className="font-mono text-[10px] font-bold uppercase text-zinc-500">{r.source}</p>
                  <p className="font-display mt-1 text-sm font-bold leading-snug text-zinc-900">{r.headline ?? r.title}</p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </>
  );
}
