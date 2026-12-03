import type { MetadataRoute } from "next";
import { prisma } from "../lib/db";
import { isSiteOnline } from "../lib/site-switch";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!(await isSiteOnline())) return [];
  const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const arts = await prisma.article.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
    take: 500,
    select: { id: true, slug: true, publishedAt: true, updatedAt: true },
  });
  return [
    { url: base, lastModified: new Date(), changeFrequency: "always", priority: 1 },
    ...arts.map((a) => ({
      url: `${base}/noticia/${a.slug ?? a.id}`,
      lastModified: a.updatedAt ?? a.publishedAt,
      changeFrequency: "hourly" as const,
      priority: 0.8,
    })),
  ];
}
