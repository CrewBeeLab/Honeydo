import { rm } from "node:fs/promises";

await Promise.all([
  rm("build", { recursive: true, force: true }),
  rm("artifacts", { recursive: true, force: true }),
  rm("reports", { recursive: true, force: true }),
  rm("runtime", { recursive: true, force: true }),
  rm(".honeydo", { recursive: true, force: true }),
  rm(".honeydo-development", { recursive: true, force: true }),
  rm(".honeydo-preview", { recursive: true, force: true }),
  rm(".honeydo-release", { recursive: true, force: true }),
  rm(".honeydo-data", { recursive: true, force: true }),
  rm("dist", { recursive: true, force: true }),
  rm("apps/web/dist", { recursive: true, force: true }),
  rm("dist-api", { recursive: true, force: true }),
  rm("dist-worker", { recursive: true, force: true }),
  rm("dist-repositories", { recursive: true, force: true }),
  rm("dist-packages", { recursive: true, force: true }),
  rm("test-results", { recursive: true, force: true }),
  rm("coverage", { recursive: true, force: true }),
]);
