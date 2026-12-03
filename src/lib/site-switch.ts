import { prisma } from "./db";

/** Interruptor padrão do portal: altere para true para ligar por padrão, ou use o botão no /admin. */
export const DEFAULT_SITE_ONLINE = false;

export async function isSiteOnline(): Promise<boolean> {
  try {
    const row = await prisma.macro.findUnique({ where: { key: "site:online" } });
    if (row) return row.label === "true";
  } catch {}
  return DEFAULT_SITE_ONLINE;
}

export async function setSiteOnline(online: boolean): Promise<void> {
  await prisma.macro.upsert({
    where: { key: "site:online" },
    update: { label: online ? "true" : "false", value: online ? 1 : 0, updatedAt: new Date() },
    create: { key: "site:online", label: online ? "true" : "false", value: online ? 1 : 0, unit: "bool", refDate: "switch", source: "Admin", updatedAt: new Date() },
  });
}
