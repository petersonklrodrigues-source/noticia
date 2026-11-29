import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await prisma.macro.findMany({ where: { key: { in: ["monetize:sidebar", "monetize:in-article"] } } });
  const parse = (k: string) => {
    const r = rows.find((x) => x.key === k);
    try { return r ? JSON.parse(r.label) : { mode: "off" }; } catch { return { mode: "off" }; }
  };
  return NextResponse.json({ sidebar: parse("monetize:sidebar"), "in-article": parse("monetize:in-article") });
}
