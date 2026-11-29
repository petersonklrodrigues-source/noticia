import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { prisma } from "./db";

export const SESSION_COOKIE = "am_admin";
const MAX_FAILS = 5;
const LOCK_MIN = 15;
const secret = () => process.env.SESSION_SECRET || "dev-insecure-change-me";

export function hashPassword(pw: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pw, salt, 64).toString("hex")}`;
}
export function verifyPassword(pw: string, stored: string): boolean {
  const [salt, h] = stored.split(":");
  if (!salt || !h) return false;
  const a = Buffer.from(h, "hex"), b = scryptSync(pw, salt, 64);
  return a.length === b.length && timingSafeEqual(a, b);
}

const sign = (p: string) => createHmac("sha256", secret()).update(p).digest("base64url");
export function makeToken(username: string, hours = 8): string {
  const p = `${username}.${Date.now() + hours * 3600000}`;
  return `${Buffer.from(p).toString("base64url")}.${sign(p)}`;
}
export function readToken(t?: string): string | null {
  if (!t) return null;
  const [b, s] = t.split(".");
  if (!b || !s) return null;
  const p = Buffer.from(b, "base64url").toString();
  const exp = sign(p);
  if (exp.length !== s.length || !timingSafeEqual(Buffer.from(exp), Buffer.from(s))) return null;
  const [user, until] = [p.slice(0, p.lastIndexOf(".")), Number(p.slice(p.lastIndexOf(".") + 1))];
  return until > Date.now() ? user : null;
}

export async function currentAdmin() {
  const store = await cookies();
  const u = readToken(store.get(SESSION_COOKIE)?.value);
  return u ? prisma.adminUser.findUnique({ where: { username: u } }) : null;
}

export async function clientKey(username: string): Promise<string> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") || "local").split(",")[0].trim();
  return `${ip}|${username.toLowerCase()}`;
}

/** Rate limit: 5 falhas em 15 min → bloqueio. Considera tanto IP+usuário quanto o usuário global. */
export async function lockStatus(key: string, username: string): Promise<{ locked: boolean; minutes: number }> {
  const since = new Date(Date.now() - LOCK_MIN * 60000);
  for (const k of [key, `*|${username.toLowerCase()}`]) {
    const attempts = await prisma.loginAttempt.findMany({ where: { key: k, at: { gte: since } }, orderBy: { at: "desc" }, take: MAX_FAILS });
    const consecutive = attempts.findIndex((a) => a.ok);
    const fails = consecutive === -1 ? attempts.length : consecutive;
    if (fails >= MAX_FAILS) return { locked: true, minutes: Math.ceil((attempts[0].at.getTime() + LOCK_MIN * 60000 - Date.now()) / 60000) };
  }
  return { locked: false, minutes: 0 };
}
export async function recordAttempt(key: string, username: string, ok: boolean) {
  await prisma.loginAttempt.createMany({ data: [{ key, ok }, { key: `*|${username.toLowerCase()}`, ok }] });
}

export async function ensureAdmin() {
  const n = await prisma.adminUser.count();
  if (n === 0) {
    const user = process.env.ADMIN_INITIAL_USER || "admin";
    const pw = process.env.ADMIN_INITIAL_PASSWORD || "AlertaMundo@2026";
    await prisma.adminUser.create({ data: { username: user, passwordHash: hashPassword(pw), mustChange: true } });
    console.log(`\n[ALERTA MUNDO] Credenciais iniciais do /admin → usuário: ${user} | senha: ${pw}  (troque no primeiro acesso)\n`);
  }
}
