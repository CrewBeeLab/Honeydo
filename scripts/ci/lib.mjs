import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const reportsDir = join(repoRoot, "reports", "ci");

export function pathFromRoot(...parts) {
  return join(repoRoot, ...parts);
}

export function toRepoPath(filePath) {
  return relative(repoRoot, filePath).replaceAll("\\", "/");
}

export async function ensureReportsDir() {
  await mkdir(reportsDir, { recursive: true });
}

export async function readText(relativePath) {
  return readFile(pathFromRoot(relativePath), "utf8");
}

export async function readJson(relativePath) {
  return JSON.parse(await readText(relativePath));
}

export function exists(relativePath) {
  return existsSync(pathFromRoot(relativePath));
}

export async function writeReport(name, data, markdown) {
  await ensureReportsDir();
  await writeFile(join(reportsDir, `${name}.json`), `${JSON.stringify(data, null, 2)}\n`, "utf8");
  await writeFile(join(reportsDir, `${name}.md`), markdown, "utf8");
}

export async function walkFiles(relativeDir = ".", predicate = () => true) {
  const base = pathFromRoot(relativeDir);
  const results = [];
  if (!existsSync(base)) return results;

  async function walk(current) {
    const entries = await readdir(current, { withFileTypes: true });
    for (const entry of entries) {
      if (["node_modules", ".git", "build", "artifacts", "reports", "runtime", ".honeydo", ".honeydo-development", ".honeydo-preview", ".honeydo-release", ".honeydo-data", "dist", "dist-api", "dist-worker", "dist-repositories", "dist-packages", "test-results"].includes(entry.name)) continue;
      const fullPath = join(current, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
        continue;
      }
      if (entry.isFile() && predicate(fullPath)) results.push(toRepoPath(fullPath));
    }
  }

  const baseStat = await stat(base);
  if (baseStat.isDirectory()) await walk(base);
  return results.sort();
}

export function run(command, args = [], options = {}) {
  const commandLine = [command, ...args.map((arg) => String(arg).includes(" ") ? `"${String(arg).replaceAll('"', '\\"')}"` : String(arg))].join(" ");
  const result = spawnSync(commandLine, [], {
    cwd: repoRoot,
    encoding: "utf8",
    shell: true,
    ...options,
  });
  return {
    command: commandLine,
    status: result.status,
    ok: result.status === 0,
    stdout: (result.stdout ?? "").trim(),
    stderr: (result.stderr ?? "").trim(),
  };
}

export function table(headers, rows) {
  const head = `| ${headers.join(" | ")} |`;
  const sep = `| ${headers.map(() => "---").join(" | ")} |`;
  const body = rows.map((row) => `| ${row.map((cell) => String(cell).replaceAll("\n", "<br>")).join(" | ")} |`);
  return [head, sep, ...body].join("\n");
}

export function failIfIssues(title, issues) {
  if (issues.length === 0) return;
  console.error(`${title} failed:`);
  for (const issue of issues) console.error(`- ${issue}`);
  process.exit(1);
}
