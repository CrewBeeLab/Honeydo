import { loadProjectEnv, mustRun, run } from "./lib.mjs";

const [mode, ...flags] = process.argv.slice(2);
if (!mode || !["development", "release"].includes(mode)) {
  console.error("Usage: node scripts/deploy/data-reset.mjs <development|release> [--confirm] [--backup-first]");
  process.exit(1);
}
loadProjectEnv();

const confirmed = flags.includes("--confirm");
const backupFirst = flags.includes("--backup-first");
const externalDatabase = process.env.HONEYDO_DATABASE_MODE === "external";
const composeProjectName = mode === "release" ? "honeydo-release" : "honeydo-development";
const composeArgs = mode === "release"
  ? ["compose", "-f", externalDatabase ? "docker-compose.release.external-db.yml" : "docker-compose.release.yml"]
  : ["compose"];
const volumes = mode === "release"
  ? [externalDatabase ? undefined : "honeydo_release_postgres_data", "honeydo_release_redis_data"].filter(Boolean)
  : [externalDatabase ? undefined : "honeydo_development_postgres_data", "honeydo_development_redis_data"].filter(Boolean);

console.log(`Honeydo ${mode} data-reset ${confirmed ? "CONFIRMED" : "dry-run"}`);
console.log(`Compose project: ${composeProjectName}`);
console.log(`Database mode: ${externalDatabase ? "external" : "compose-managed"}`);
console.log("Volumes that would be removed:");
for (const volume of volumes) console.log(`- ${volume}`);

if (!confirmed) {
  console.log("Dry-run only. Re-run with --confirm to delete listed Compose-managed data volumes.");
  if (mode === "release") console.log("Release data reset also requires --backup-first.");
  process.exit(0);
}

if (mode === "release" && !backupFirst) {
  console.error("Refusing release data reset without --backup-first. Create and verify a backup before deleting release data.");
  process.exit(1);
}

mustRun("docker", [...composeArgs, "down"], { env: { COMPOSE_PROJECT_NAME: composeProjectName } });
for (const volume of volumes) {
  const inspected = run("docker", ["volume", "inspect", volume]);
  if (!inspected.ok) {
    console.log(`Volume not found, skipping: ${volume}`);
    continue;
  }
  mustRun("docker", ["volume", "rm", volume]);
}

console.log("Honeydo data reset completed for Compose-managed volumes.");
