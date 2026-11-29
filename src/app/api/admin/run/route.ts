import { NextResponse } from "next/server";
import { currentAdmin } from "../../../../lib/auth";
import { runCycle, runSingle } from "../../../../lib/agents/orchestrator";
import { plantaoAgent } from "../../../../lib/agents/agents";
import { runAgent } from "../../../../lib/agents/registry";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  if (!(await currentAdmin())) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  const { agent } = await req.json().catch(() => ({ agent: "diretor" }));
  if (agent === "health") return NextResponse.json(await runAgent("plantao", plantaoAgent));
  if (agent === "cycle" || agent === "diretor") return NextResponse.json(await runCycle(true));
  return NextResponse.json(await runSingle(String(agent)));
}
