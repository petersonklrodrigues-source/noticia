import { ensureAdmin } from "../src/lib/auth";
import { ensureAgents } from "../src/lib/agents/registry";

(async () => {
  await ensureAgents();
  await ensureAdmin();
  process.exit(0);
})();
