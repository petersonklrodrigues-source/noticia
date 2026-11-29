import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { currentAdmin } from "../../../../lib/auth";
import { AGENTS } from "../../../../lib/agents/registry";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await currentAdmin())) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  const [states, health, counts, recent, audit] = await Promise.all([
    prisma.agentState.findMany(),
    prisma.apiHealth.findMany({ orderBy: [{ grp: "asc" }, { name: "asc" }] }),
    prisma.article.groupBy({ by: ["status"], _count: true }),
    prisma.article.findMany({ where: { status: { in: ["PUBLISHED", "REJECTED"] } }, orderBy: { decidedAt: "desc" }, take: 40, select: { id: true, title: true, headline: true, status: true, reason: true, source: true, section: true, decidedAt: true, link: true } }),
    prisma.auditLog.findMany({ orderBy: { at: "desc" }, take: 15 }),
  ]);
  return NextResponse.json({
    agents: AGENTS.map((a) => ({ ...a, state: states.find((s) => s.id === a.id) ?? null })),
    health, counts: Object.fromEntries(counts.map((c) => [c.status, c._count])), recent, audit,
  });
}
