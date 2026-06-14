import { mustRun } from "./deploy/lib.mjs";

const target = process.argv[2] ?? "all";
const validTargets = new Set(["all", "source", "docker", "packages"]);

if (!validTargets.has(target)) {
  console.error("Usage: node scripts/build.mjs [all|source|docker|packages]");
  process.exit(1);
}

if (target === "all" || target === "source") buildSource();
if (target === "all" || target === "docker") buildDockerImages();
if (target === "all" || target === "packages") buildPackages();

function buildSource() {
  mustRun("npm", ["run", "build:web"]);
  mustRun("npm", ["run", "build:repositories"]);
  mustRun("npm", ["run", "build:api"]);
  mustRun("npm", ["run", "build:worker"]);
}

function buildDockerImages() {
  mustRun("npm", ["run", "deploy:release:build"]);
}

function buildPackages() {
  mustRun("npm", ["run", "package:development"]);
  mustRun("npm", ["run", "package:release"]);
}
