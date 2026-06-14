import { existsSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { pathFromRoot, run } from "./lib.mjs";

const command = process.argv[2] ?? "help";
const stateDir = pathFromRoot("runtime", "preview");
const pidFile = join(stateDir, "pids.json");

async function start() {
  await mkdir(stateDir, { recursive: true });
  const docker = run("docker", ["compose", "up", "-d"]);
  if (!docker.ok) console.warn("Docker Compose services were not started:", docker.stderr || docker.stdout);
  const migrate = run("npm", ["run", "prisma:migrate:deploy"]);
  if (!migrate.ok) {
    console.error("Prisma migration failed. Preview requires PostgreSQL/pgvector and an up-to-date schema.");
    console.error(migrate.stderr || migrate.stdout);
    process.exit(1);
  }

  const services = [
    { name: "api", command: "npm", args: ["run", "dev:api"], log: "api.log" },
    { name: "web", command: "npm", args: ["run", "dev:web"], log: "web.log" },
    { name: "worker", command: "npm", args: ["run", "dev:worker"], log: "worker.log" },
  ];
  const pids = [];
  for (const service of services) {
    const logPath = join(stateDir, service.log);
    const logFd = openSync(logPath, "a");
    const child = spawn(service.command, service.args, { cwd: pathFromRoot(), shell: true, detached: true, stdio: ["ignore", logFd, logFd] });
    child.unref();
    pids.push({ name: service.name, pid: child.pid, log: logPath });
  }
  writeFileSync(pidFile, `${JSON.stringify({ startedAt: new Date().toISOString(), pids }, null, 2)}\n`, "utf8");
  console.log("Honeydo preview starting:");
  console.log("- Web: http://localhost:3000/");
  console.log("- API: http://localhost:4000/health");
  console.log(`- Logs/PIDs: ${stateDir}`);
}

function stop() {
  if (!existsSync(pidFile)) {
    console.log("No preview pid file found.");
  } else {
    const state = JSON.parse(readFileSync(pidFile, "utf8"));
    for (const item of state.pids ?? []) {
      if (process.platform === "win32") {
        spawnSync("taskkill", ["/PID", String(item.pid), "/T", "/F"], { shell: true, stdio: "ignore" });
      } else {
        try {
          process.kill(-item.pid, "SIGTERM");
        } catch (groupError) {
          try {
            process.kill(item.pid, "SIGTERM");
          } catch (processError) {
            console.warn(`Could not stop ${item.name}:`, processError instanceof Error ? processError.message : processError, groupError instanceof Error ? groupError.message : groupError);
          }
        }
      }
      console.log(`Stopped ${item.name} (${item.pid})`);
    }
  }
  const docker = run("docker", ["compose", "down"]);
  if (!docker.ok) console.warn("Docker Compose down failed:", docker.stderr || docker.stdout);
}

function logs() {
  if (!existsSync(pidFile)) {
    console.log("No preview pid file found.");
    return;
  }
  const state = JSON.parse(readFileSync(pidFile, "utf8"));
  for (const item of state.pids ?? []) console.log(`${item.name}: ${item.log}`);
}

switch (command) {
  case "up": await start(); break;
  case "down": stop(); break;
  case "logs": logs(); break;
  default:
    console.log("Usage: node scripts/ci/preview.mjs <up|down|logs>");
}
