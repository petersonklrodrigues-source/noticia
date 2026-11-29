import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";

export const dynamic = "force-dynamic";

/** Pulso leve (somente banco local) para auto-refresh silencioso no frontend. */
export async function GET() {
  const [latest, total] = await Promise.all([
    prisma.article.findFirst({ where: { status: "PUBLISHED" }, orderBy: [{ updatedAt: "desc" }, { publishedAt: "desc" }], select: { id: true, publishedAt: true, updatedAt: true } }),
    prisma.article.count({ where: { status: "PUBLISHED" } }),
  ]);
  const ts = Math.max(latest?.publishedAt?.getTime() ?? 0, latest?.updatedAt?.getTime() ?? 0);
  return NextResponse.json({ ts, total });
}
