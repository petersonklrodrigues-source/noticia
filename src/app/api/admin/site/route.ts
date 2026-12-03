import { NextResponse } from "next/server";
import { currentAdmin } from "../../../../lib/auth";
import { isSiteOnline, setSiteOnline } from "../../../../lib/site-switch";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await currentAdmin())) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  return NextResponse.json({ online: await isSiteOnline() });
}

export async function POST(req: Request) {
  if (!(await currentAdmin())) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const online = Boolean(body.online);
  await setSiteOnline(online);
  return NextResponse.json({ ok: true, online });
}
