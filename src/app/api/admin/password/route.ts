import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { currentAdmin, hashPassword, verifyPassword } from "../../../../lib/auth";

export async function POST(req: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  const { current, next } = await req.json().catch(() => ({}));
  if (!verifyPassword(String(current ?? ""), admin.passwordHash)) return NextResponse.json({ error: "Senha atual incorreta." }, { status: 400 });
  const n = String(next ?? "");
  if (n.length < 10 || !/[A-Za-z]/.test(n) || !/\d/.test(n) || n === "AlertaMundo@2026") return NextResponse.json({ error: "Nova senha: mín. 10 caracteres, com letras e números, diferente da padrão." }, { status: 400 });
  await prisma.adminUser.update({ where: { id: admin.id }, data: { passwordHash: hashPassword(n), mustChange: false } });
  return NextResponse.json({ ok: true });
}
