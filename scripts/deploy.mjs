import { mustRun } from "./deploy/lib.mjs";

const [mode = "release", command = "up", ...rest] = process.argv.slice(2);
const validModes = new Set(["development", "release"]);
const validCommands = new Set(["up", "down", "logs", "status", "build", "config", "restart", "data-reset"]);

if (!validModes.has(mode) || !validCommands.has(command)) {
  console.error("Usage: node scripts/deploy.mjs <development|release> <up|down|logs|status|build|config|restart|data-reset> [flags]");
  process.exit(1);
}

const script = command === "data-reset" ? "scripts/deploy/data-reset.mjs" : "scripts/deploy/manage.mjs";
const args = command === "data-reset" ? [script, mode, ...rest] : [script, mode, command, ...rest];
mustRun("node", args);
