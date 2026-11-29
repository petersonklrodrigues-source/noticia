import { ensureAdmin } from "../src/lib/auth";
import { ensureAgents } from "../src/lib/agents/registry";
import { prisma } from "../src/lib/db";
import { DEFAULT_ADS } from "../src/lib/ads-default";

(async () => {
  await ensureAgents();
  await ensureAdmin();
  for (const pos of ["sidebar", "in-article"] as const) {
    const key = `monetize:${pos}`;
    await prisma.macro.upsert({
      where: { key },
      update: {},
      create: { key, label: JSON.stringify(DEFAULT_ADS[pos]), value: 1, unit: "json", refDate: "ativo", source: "Padrão", updatedAt: new Date() },
    });
  }
  process.exit(0);
})();
