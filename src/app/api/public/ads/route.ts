import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { DEFAULT_ADS } from "../../../../lib/ads-default";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await prisma.macro.findMany({ where: { key: { in: ["monetize:sidebar", "monetize:in-article"] } } });
  const parse = (pos: "sidebar" | "in-article") => {
    const r = rows.find((x) => x.key === `monetize:${pos}`);
    try { return r ? JSON.parse(r.label) : DEFAULT_ADS[pos]; } catch { return DEFAULT_ADS[pos]; }
  };
  return NextResponse.json({ sidebar: parse("sidebar"), "in-article": parse("in-article") });
}
