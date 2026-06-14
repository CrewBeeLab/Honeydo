import { existsSync } from "node:fs";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

const target = process.argv[2];
const modeArg = process.argv.find((arg) => arg === "development" || arg === "release");
const shouldWrite = process.argv.includes("--write");
if (!target || !existsSync(target)) {
  console.error("Usage: node scripts/deploy/inspect-package.mjs <package-directory> [development|release] [--write]");
  process.exit(1);
}

const packageMode = modeArg ?? inferPackageMode(target);
const result = await inspectPackage(target, packageMode);
console.log(JSON.stringify(result, null, 2));
if (shouldWrite) await writeFile(join(target, "PACKAGE-INSPECT.json"), `${JSON.stringify(result, null, 2)}\n`, "utf8");
if (result.status !== "pass") process.exit(1);

function inferPackageMode(root) {
  const name = basename(root).toLowerCase();
  return name.includes("development") ? "development" : "release";
}

async function inspectPackage(root, packageMode) {
  const files = await listFiles(root);
  const findings = [];
  if (packageMode === "release") {
    for (const requiredFile of requiredReleasePackageFiles()) {
      if (!files.includes(requiredFile)) findings.push({ path: requiredFile, rule: "release-required-file-missing" });
    }
  }
  for (const file of files) {
    const lower = file.toLowerCase();
    if (/(^|\/)\.env($|\.)/.test(lower) && lower !== ".env.example") findings.push({ path: file, rule: "real-env-file" });
    if (/\.(pem|key|p12|pfx)$/i.test(file)) findings.push({ path: file, rule: "private-key-file" });
    if (/\.(db|sqlite|sqlite3|mv\.db)$/i.test(file)) findings.push({ path: file, rule: "local-database-file" });
    if (/\.(bak|backup|dump)$/i.test(file)) findings.push({ path: file, rule: "backup-file" });
    if (/\.sql(\.gz)?$/i.test(file) && !file.startsWith("packages/db/prisma/migrations/")) findings.push({ path: file, rule: "database-dump-file" });
    if (packageMode === "release" && !isAllowedReleasePackageFile(file)) findings.push({ path: file, rule: "release-denied-path-not-in-allowlist" });
    if (packageMode === "release" && /^docs\//.test(file)) findings.push({ path: file, rule: "release-denied-source-docs" });
    if (packageMode === "release" && /^(tests\/|scripts\/ci\/|scripts\/e2e\/|apps\/worker\/|packages\/repositories\/|infra\/)/.test(file)) findings.push({ path: file, rule: "release-denied-internal-or-development-path" });
    if (packageMode === "release" && /^apps\/web\/src\//.test(file)) findings.push({ path: file, rule: "release-denied-web-source" });
    if (packageMode === "release" && /^agent\//.test(file) && file !== "agent/product-integrations/honeydo/waggle-tool-registry.sample.json") findings.push({ path: file, rule: "release-denied-agent-source" });
    if (packageMode === "release" && /(\/|^)(__tests__|test|tests|fixtures)(\/|$)|\.(test|spec)\.[cm]?[jt]sx?$/i.test(file)) findings.push({ path: file, rule: "release-denied-test-or-fixture" });
    if (packageMode === "release" && /(development|product|architecture|internal|project-view).*\.md$/i.test(file) && !isAllowedReleaseDocument(file)) findings.push({ path: file, rule: "release-denied-internal-development-product-or-architecture-document" });
    if (packageMode === "release" && file.endsWith(".md") && !isAllowedReleaseDocument(file)) findings.push({ path: file, rule: "release-denied-document" });
    if (await containsPrivateKey(join(root, file))) findings.push({ path: file, rule: "private-key-content" });
  }
  return { status: findings.length === 0 ? "pass" : "fail", checkedAt: new Date().toISOString(), packageMode, checkedFiles: files.length, findings };
}

async function listFiles(root) {
  const files = [];
  async function walk(current, prefix = "") {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;
      const fullPath = join(current, entry.name);
      if (entry.isDirectory() && shouldSkipInspectGeneratedPath(relativePath)) continue;
      if (entry.isDirectory()) await walk(fullPath, relativePath);
      else if (entry.isFile()) files.push(relativePath.replaceAll("\\", "/"));
    }
  }
  await walk(root);
  return files.sort();
}

function shouldSkipInspectGeneratedPath(relativePath) {
  const normalized = relativePath.replaceAll("\\", "/");
  const segments = normalized.split("/");
  return segments.includes("node_modules") || normalized === "packages/db/src/generated" || normalized.startsWith("packages/db/src/generated/") || normalized === "runtime" || normalized.startsWith("runtime/");
}

function isAllowedReleaseDocument(file) {
  return ["README.md", "QUICKSTART-DEPLOYMENT.md", "HONEYDO-MANUAL.md"].includes(file);
}

function isAllowedReleasePackageFile(file) {
  const exactAllowed = new Set([
    ".dockerignore",
    ".env.example",
    "CHECKSUMS.sha256",
    "Dockerfile",
    "HONEYDO-MANUAL.md",
    "HONEYDO-PACKAGE.json",
    "PACKAGE-INSPECT.json",
    "QUICKSTART-DEPLOYMENT.md",
    "README.md",
    "docker-compose.release.external-db.yml",
    "docker-compose.release.yml",
    "package-lock.json",
    "package.json",
    "prisma.config.ts",
    "release-manifest.json",
    "tsconfig.json",
    "agent/product-integrations/honeydo/waggle-tool-registry.sample.json",
    "apps/api/package.json",
    "apps/web/package.json",
    "packages/db/package.json",
    "packages/shared/package.json",
    "scripts/deploy/data-reset.mjs",
    "scripts/deploy/inspect-package.mjs",
    "scripts/deploy/install.mjs",
    "scripts/deploy/lib.mjs",
    "scripts/deploy/manage.mjs",
  ]);
  if (exactAllowed.has(file)) return true;
  return ["apps/api/src/", "apps/web/dist/", "packages/db/prisma/", "packages/db/src/", "packages/shared/src/"].some((prefix) => file.startsWith(prefix));
}

function requiredReleasePackageFiles() {
  return [
    ".dockerignore",
    ".env.example",
    "Dockerfile",
    "HONEYDO-MANUAL.md",
    "HONEYDO-PACKAGE.json",
    "QUICKSTART-DEPLOYMENT.md",
    "README.md",
    "apps/api/package.json",
    "apps/api/src/main.ts",
    "apps/web/dist/index.html",
    "apps/web/package.json",
    "docker-compose.release.external-db.yml",
    "docker-compose.release.yml",
    "package-lock.json",
    "package.json",
    "packages/db/package.json",
    "packages/db/prisma/schema.prisma",
    "packages/shared/package.json",
    "prisma.config.ts",
    "release-manifest.json",
    "scripts/deploy/data-reset.mjs",
    "scripts/deploy/inspect-package.mjs",
    "scripts/deploy/install.mjs",
    "scripts/deploy/lib.mjs",
    "scripts/deploy/manage.mjs",
    "tsconfig.json",
  ];
}

async function containsPrivateKey(filePath) {
  try {
    return /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(await readFile(filePath, "utf8"));
  } catch {
    return false;
  }
}
