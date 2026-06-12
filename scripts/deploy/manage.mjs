import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ensureDir, killPidTree, mustRun, pathFromRoot, readJson, run, spawnDetached, writeJson } from "./lib.mjs";

const [mode, command] = process.argv.slice(2);
if (!mode || !command || !["development", "release"].includes(mode) || !["up", "down", "logs", "status", "build", "config", "restart"].includes(command)) {
  console.error("Usage: node scripts/deploy/manage.mjs <development|release> <up|down|logs|status|build|config|restart>");
  process.exit(1);
}

const stateDir = pathFromRoot(`.honeydo-${mode}`);
const pidFile = join(stateDir, "pids.json");

switch (command) {
  case "up":
    await up();
    break;
  case "down":
    down();
    break;
  case "logs":
    logs();
    break;
  case "status":
    status();
    break;
  case "build":
    build();
    break;
  case "config":
    config();
    break;
  case "restart":
    await restart();
    break;
}

async function up() {
  await ensureDir(stateDir);
  if (mode === "development") {
    mustRun("docker", ["compose", "up", "-d", "postgres", "redis"]);
    mustRun("npm", ["run", "prisma:migrate:deploy"]);
    const services = [
      { name: "api", command: "npm", args: ["run", "dev:api"], log: "api.log", env: { NODE_ENV: "development" } },
      { name: "web", command: "npm", args: ["run", "dev:web"], log: "web.log", env: { NODE_ENV: "development" } },
      { name: "worker", command: "npm", args: ["run", "dev:worker"], log: "worker.log", env: { NODE_ENV: "development" } },
    ];
    const pids = services.map((service) => spawnDetached(service, stateDir));
    writeJson(pidFile, { mode, startedAt: new Date().toISOString(), pids });
    console.log("Honeydo development deployment started:");
    console.log("- Web: http://localhost:3000/");
    console.log("- API: http://localhost:4000/health");
    console.log(`- Logs: ${stateDir}`);
    return;
  }

  mustRun("docker", ["compose", "-f", "docker-compose.release.yml", "up", "-d", "--build"]);
  console.log("Honeydo release deployment started with docker-compose.release.yml:");
  console.log("- Web: http://localhost:3000/");
  console.log("- API: http://localhost:4000/health");
}

function down() {
  if (mode === "development") {
    const state = readJson(pidFile, { pids: [] });
    for (const item of state.pids ?? []) {
      killPidTree(item.pid);
      console.log(`Stopped ${item.name} (${item.pid})`);
    }
    const docker = run("docker", ["compose", "down"]);
    if (!docker.ok) console.warn(docker.stderr || docker.stdout);
    return;
  }
  mustRun("docker", ["compose", "-f", "docker-compose.release.yml", "down"]);
}

function logs() {
  if (mode === "development") {
    if (!existsSync(pidFile)) {
      console.log("No development pid file found.");
      return;
    }
    const state = JSON.parse(readFileSync(pidFile, "utf8"));
    for (const item of state.pids ?? []) console.log(`${item.name}: ${item.log}`);
    return;
  }
  mustRun("docker", ["compose", "-f", "docker-compose.release.yml", "logs", "--tail", "200"]);
}

function status() {
  if (mode === "development") {
    if (!existsSync(pidFile)) {
      console.log("Honeydo development deployment is not tracked as running.");
      return;
    }
    console.log(readFileSync(pidFile, "utf8"));
    return;
  }
  mustRun("docker", ["compose", "-f", "docker-compose.release.yml", "ps"]);
}

function build() {
  if (mode === "development") {
    console.log("Honeydo development deployment runs source services and only needs dependency containers; no product image build is required.");
    mustRun("docker", ["compose", "pull", "postgres", "redis"]);
    return;
  }
  mustRun("docker", ["compose", "-f", "docker-compose.release.yml", "build"]);
}

function config() {
  if (mode === "development") {
    mustRun("docker", ["compose", "config", "--quiet"]);
    return;
  }
  mustRun("docker", ["compose", "-f", "docker-compose.release.yml", "config", "--quiet"]);
}

async function restart() {
  down();
  await up();
}
