import { existsSync } from "node:fs";
import { join } from "node:path";
import { copyFileIfExists, copyIfExists, ensureDir, mustRun, pathFromRoot, readJson, removeIfExists } from "./lib.mjs";

const mode = process.argv[2];
if (!mode || !["development", "release"].includes(mode)) {
  console.error("Usage: node scripts/deploy/package.mjs <development|release>");
  process.exit(1);
}

const pkg = readJson(pathFromRoot("package.json"), { version: "0.0.0" });
const version = process.env.HONEYDO_PACKAGE_VERSION ?? pkg.version ?? "0.0.0";
const packageName = `honeydo-${mode}-${version}`;
const distRoot = pathFromRoot("dist-packages");
const staging = join(distRoot, packageName);
const archive = join(distRoot, `${packageName}.tgz`);

console.log(`Preparing Honeydo ${mode} package ${packageName}...`);
removeIfExists(staging);
await ensureDir(staging);
await ensureDir(distRoot);

if (mode === "development") {
  mustRun("npm", ["run", "ci:discover"]);
  mustRun("npm", ["run", "ci:doctor"]);
  mustRun("npm", ["run", "ci:prisma"]);
  mustRun("npm", ["run", "ci:static"]);
  mustRun("npm", ["run", "ci:test"]);
} else {
  mustRun("npm", ["run", "ci:local"]);
}

const directories = ["apps", "packages", "agent", "charts", "infra", "scripts", "docs"];
const files = [
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "prisma.config.ts",
  "docker-compose.yml",
  "docker-compose.release.yml",
  ".dockerignore",
  ".env.example",
  "README.md",
];

for (const dir of directories) await copyIfExists(pathFromRoot(dir), join(staging, dir));
for (const file of files) await copyFileIfExists(pathFromRoot(file), join(staging, file));

await copyFileIfExists(pathFromRoot("docs", "cicd.md"), join(staging, "QUICKSTART-CICD.md"));
await copyFileIfExists(pathFromRoot("docs", "deployment.md"), join(staging, "QUICKSTART-DEPLOYMENT.md"));

if (existsSync(archive)) removeIfExists(archive);
mustRun("tar", ["-czf", archive, "-C", distRoot, packageName]);

console.log(`Created ${archive}`);
