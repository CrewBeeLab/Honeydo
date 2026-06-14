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
  for (const file of files) {
    const lower = file.toLowerCase();
    if (/(^|\/)\.env($|\.)/.test(lower) && lower !== ".env.example") findings.push({ path: file, rule: "real-env-file" });
    if (/\.(pem|key|p12|pfx)$/i.test(file)) findings.push({ path: file, rule: "private-key-file" });
    if (/\.(db|sqlite|sqlite3|mv\.db)$/i.test(file)) findings.push({ path: file, rule: "local-database-file" });
    if (/\.(bak|backup|dump)$/i.test(file)) findings.push({ path: file, rule: "backup-file" });
    if (/\.sql(\.gz)?$/i.test(file) && !file.startsWith("packages/db/prisma/migrations/")) findings.push({ path: file, rule: "database-dump-file" });
    if (packageMode === "release" && /^docs\//.test(file)) findings.push({ path: file, rule: "release-denied-source-docs" });
    if (packageMode === "release" && /^(tests\/|scripts\/ci\/|scripts\/e2e\/)/.test(file)) findings.push({ path: file, rule: "release-denied-internal-or-development-path" });
    if (packageMode === "release" && /(development|product|architecture|internal|project-view).*\.md$/i.test(file) && !["README.md", "QUICKSTART-CICD.md", "QUICKSTART-DEPLOYMENT.md", "HONEYDO-MANUAL.md"].includes(file)) findings.push({ path: file, rule: "release-denied-internal-development-product-or-architecture-document" });
    if (packageMode === "release" && file.endsWith(".md") && !["README.md", "QUICKSTART-CICD.md", "QUICKSTART-DEPLOYMENT.md", "HONEYDO-MANUAL.md"].includes(file)) findings.push({ path: file, rule: "release-denied-document" });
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
      if (entry.isDirectory()) await walk(fullPath, relativePath);
      else if (entry.isFile()) files.push(relativePath.replaceAll("\\", "/"));
    }
  }
  await walk(root);
  return files.sort();
}

async function containsPrivateKey(filePath) {
  try {
    return /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(await readFile(filePath, "utf8"));
  } catch {
    return false;
  }
}
