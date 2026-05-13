import { rm } from "node:fs/promises";

await Promise.all([
  rm("dist", { recursive: true, force: true }),
  rm("apps/web/dist", { recursive: true, force: true }),
  rm("dist-api", { recursive: true, force: true }),
]);
