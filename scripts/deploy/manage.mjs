import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ensureDir, killPidTree, loadProjectEnv, mustRun, pathFromRoot, readJson, run, spawnDetached, writeJson } from "./lib.mjs";

const [mode, command] = process.argv.slice(2);
if (!mode || !command || !["development", "release"].includes(mode) || !["up", "down", "logs", "status", "build", "config", "restart"].includes(command)) {
  console.error("Usage: node scripts/deploy/manage.mjs <development|release> <up|down|logs|status|build|config|restart>");
  process.exit(1);
}

const stateDir = pathFromRoot("runtime", mode);
const pidFile = join(stateDir, "pids.json");
const composeProjectNames = { development: "honeydo-development", release: "honeydo-release" };
loadProjectEnv();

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
    const dependencyServices = isExternalDatabaseMode() ? ["redis"] : ["postgres", "redis"];
    mustRun("docker", ["compose", "up", "-d", ...dependencyServices], { env: composeEnv() });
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

  const composeFile = releaseComposeFile();
  mustRun("docker", ["compose", "-f", composeFile, "up", "-d", "--build"], { env: composeEnv() });
  console.log(`Honeydo release deployment started with ${composeFile}:`);
  console.log("- Web: http://localhost:3000/");
  console.log("- Health: http://localhost:3000/health");
}

function down() {
  if (mode === "development") {
    const state = readJson(pidFile, { pids: [] });
    for (const item of state.pids ?? []) {
      killPidTree(item.pid);
      console.log(`Stopped ${item.name} (${item.pid})`);
    }
    const docker = run("docker", ["compose", "down"], { env: composeEnv() });
    if (!docker.ok) console.warn(docker.stderr || docker.stdout);
    return;
  }
  mustRun("docker", [...releaseComposeArgs(), "down"], { env: composeEnv() });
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
  mustRun("docker", [...releaseComposeArgs(), "logs", "--tail", "200"], { env: composeEnv() });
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
  mustRun("docker", [...releaseComposeArgs(), "ps"], { env: composeEnv() });
}

function build() {
  if (mode === "development") {
    console.log("Honeydo development deployment runs source services and only needs dependency containers; no product image build is required.");
    const dependencyServices = isExternalDatabaseMode() ? ["redis"] : ["postgres", "redis"];
    mustRun("docker", ["compose", "pull", ...dependencyServices], { env: composeEnv() });
    return;
  }
  mustRun("docker", [...releaseComposeArgs(), "build"], { env: composeEnv() });
}

function config() {
  if (mode === "development") {
    mustRun("docker", ["compose", "config", "--quiet"], { env: composeEnv() });
    return;
  }
  mustRun("docker", [...releaseComposeArgs(), "config", "--quiet"], { env: composeEnv() });
}

async function restart() {
  down();
  await up();
}

function composeEnv() {
  return { COMPOSE_PROJECT_NAME: composeProjectNames[mode] };
}

function releaseComposeArgs() {
  return ["compose", "-f", releaseComposeFile()];
}

function releaseComposeFile() {
  return isExternalDatabaseMode() ? "docker-compose.release.external-db.yml" : "docker-compose.release.yml";
}

function isExternalDatabaseMode() {
  return process.env.HONEYDO_DATABASE_MODE === "external";
}
