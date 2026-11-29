import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { currentAdmin } from "../../../../lib/auth";
import { safeUrl } from "../../../../lib/sanitize";
import { DEFAULT_ADS } from "../../../../lib/ads-default";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await currentAdmin())) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  const rows = await prisma.macro.findMany({ where: { key: { in: ["monetize:sidebar", "monetize:in-article"] } } });
  const parse = (pos: "sidebar" | "in-article") => {
    const r = rows.find((x) => x.key === `monetize:${pos}`);
    try { return r ? JSON.parse(r.label) : DEFAULT_ADS[pos]; } catch { return DEFAULT_ADS[pos]; }
  };
  return NextResponse.json({ sidebar: parse("sidebar"), "in-article": parse("in-article") });
}

export async function POST(req: Request) {
  if (!(await currentAdmin())) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const pos = body.position === "in-article" ? "in-article" : "sidebar";
  const mode = ["off", "affiliate", "network"].includes(body.mode) ? body.mode : "off";
  const cfg = {
    mode,
    title: String(body.title ?? "").slice(0, 120),
    image: safeUrl(body.image) ?? "",
    text: String(body.text ?? "").slice(0, 220),
    link: safeUrl(body.link) ?? "",
    code: String(body.code ?? "").slice(0, 4000),
  };
  const key = `monetize:${pos}`;
  await prisma.macro.upsert({
    where: { key },
    update: { label: JSON.stringify(cfg), updatedAt: new Date() },
    create: { key, label: JSON.stringify(cfg), value: 1, unit: "json", refDate: "ativo", source: "Admin Monetização", updatedAt: new Date() },
  });
  return NextResponse.json({ ok: true, position: pos, config: cfg });
}
