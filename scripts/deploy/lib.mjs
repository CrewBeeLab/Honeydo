import { createWriteStream, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { copyFile, cp, mkdir } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { config as loadDotenv } from "dotenv";

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

export function pathFromRoot(...parts) {
  return join(repoRoot, ...parts);
}

export function loadProjectEnv() {
  loadDotenv({ path: pathFromRoot(".env"), quiet: true });
}

export function run(command, args = [], options = {}) {
  const executable = resolveExecutable(command, args);
  const result = spawnSync(executable.file, executable.args, {
    cwd: repoRoot,
    shell: false,
    encoding: "utf8",
    stdio: options.stdio ?? "pipe",
    env: { ...process.env, ...(options.env ?? {}) },
  });
  return {
    ok: result.status === 0,
    status: result.status,
    command: `${command} ${args.join(" ")}`,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

export function mustRun(command, args = [], options = {}) {
  console.log(`$ ${command} ${args.join(" ")}`);
  const result = run(command, args, { ...options, stdio: options.stdio ?? "inherit" });
  if (!result.ok) throw new Error(`Command failed: ${result.command}`);
  return result;
}

export async function ensureDir(path) {
  await mkdir(path, { recursive: true });
}

export function ensureDirSync(path) {
  mkdirSync(path, { recursive: true });
}

export function removeIfExists(path) {
  if (existsSync(path)) rmSync(path, { recursive: true, force: true });
}

export async function copyIfExists(source, target) {
  if (!existsSync(source)) return false;
  await ensureDir(dirname(target));
  await cp(source, target, { recursive: true, force: true, verbatimSymlinks: true });
  return true;
}

export async function copyFileIfExists(source, target) {
  if (!existsSync(source)) return false;
  await ensureDir(dirname(target));
  await copyFile(source, target);
  return true;
}

export function readJson(path, fallback = undefined) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf8"));
}

export function writeJson(path, value) {
  ensureDirSync(dirname(path));
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export function isWindows() {
  return process.platform === "win32";
}

export function killPidTree(pid) {
  if (isWindows()) {
    spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { shell: true, stdio: "ignore" });
    return;
  }
  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      // Already stopped.
    }
  }
}

export function spawnDetached(serviceProcess, stateDir) {
  ensureDirSync(stateDir);
  const logPath = join(stateDir, serviceProcess.log);
  const executable = resolveExecutable(serviceProcess.command, serviceProcess.args);
  const out = spawn(executable.file, executable.args, {
    cwd: repoRoot,
    shell: false,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, ...(serviceProcess.env ?? {}) },
  });
  const logFile = createWriteStream(logPath, { flags: "a" });
  out.stdout?.pipe(logFile, { end: false });
  out.stderr?.pipe(logFile, { end: false });
  out.unref();
  return { name: serviceProcess.name, pid: out.pid, log: logPath };
}

export function relativeToRoot(path) {
  return relative(repoRoot, path).replaceAll("\\", "/");
}

function resolveExecutable(command, args = []) {
  if (!isWindows()) return { file: command, args };
  const commandLine = [command, ...args].map(quoteWindowsArg).join(" ");
  return { file: process.env.ComSpec ?? "cmd.exe", args: ["/d", "/s", "/c", commandLine] };
}

function quoteWindowsArg(value) {
  const text = String(value);
  if (!/[\s"&()<>^|]/.test(text)) return text;
  return `"${text.replaceAll('"', '\\"')}"`;
}
