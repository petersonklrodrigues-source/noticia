import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { clientKey, lockStatus, makeToken, recordAttempt, SESSION_COOKIE, verifyPassword, ensureAdmin } from "../../../../lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await ensureAdmin();
  const body = await req.json().catch(() => ({}));
  const username = String(body.username ?? "").slice(0, 60);
  const password = String(body.password ?? "").slice(0, 200);
  const key = await clientKey(username);
  const lock = await lockStatus(key, username);
  if (lock.locked) return NextResponse.json({ error: `Muitas tentativas. Bloqueado por ~${lock.minutes} min.` }, { status: 429 });
  const user = await prisma.adminUser.findUnique({ where: { username } });
  const ok = !!user && verifyPassword(password, user.passwordHash);
  await recordAttempt(key, username, ok);
  if (!ok) return NextResponse.json({ error: "Usuário ou senha inválidos." }, { status: 401 });
  const res = NextResponse.json({ ok: true, mustChange: user!.mustChange });
  const isHttps = req.headers.get("x-forwarded-proto") === "https" || req.url.startsWith("https://");
  res.cookies.set(SESSION_COOKIE, makeToken(username), { httpOnly: true, sameSite: "strict", secure: isHttps, path: "/", maxAge: 8 * 3600 });
  return res;
}
