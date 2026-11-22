// Applies pending Prisma migrations before the API starts (run by `npm start`).
//
// Why: production once ran new code against an old schema, and every login
// failed with "column does not exist". Running `prisma migrate deploy` on each
// start makes that impossible: if a migration fails, this exits non-zero, the
// new instance never starts, and the host keeps serving the previous version.
//
// - Only applies migrations that haven't run yet; with none pending it takes ~1s.
// - Uses DIRECT_URL when set. Neon's pooled (PgBouncer) URL can't hold the
//   advisory lock migrations need: a run stopped mid-way leaves the lock stuck on
//   a pooled session and every later deploy times out. Without DIRECT_URL, a Neon
//   "-pooler" host is switched to its direct host, so migrations never use the pool.
// - SKIP_MIGRATIONS=1 skips this step (e.g. when migrations run elsewhere).
import { spawnSync } from "node:child_process";

if (process.env.SKIP_MIGRATIONS === "1") {
  console.log("[migrate] SKIP_MIGRATIONS=1, not applying migrations.");
  process.exit(0);
}

const raw = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!raw) {
  console.error("[migrate] Neither DIRECT_URL nor DATABASE_URL is set.");
  process.exit(1);
}
let url = raw;
let source = process.env.DIRECT_URL ? "DIRECT_URL" : "DATABASE_URL";
if (!process.env.DIRECT_URL) {
  const parsed = new URL(raw);
  if (parsed.hostname.includes("-pooler.")) {
    parsed.hostname = parsed.hostname.replace("-pooler.", ".");
    url = parsed.toString();
    source = "DATABASE_URL, direct host";
  }
}

console.log(`[migrate] Applying pending migrations (${source})...`);
const result = spawnSync("npx", ["prisma", "migrate", "deploy"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, DATABASE_URL: url },
});

if (result.status !== 0) {
  console.error("[migrate] Migration failed; not starting the server.");
  process.exit(result.status ?? 1);
}
