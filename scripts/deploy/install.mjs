import { mustRun } from "./lib.mjs";

const mode = process.argv[2];
if (!mode || !["development", "release"].includes(mode)) {
  console.error("Usage: node scripts/deploy/install.mjs <development|release>");
  process.exit(1);
}

console.log(`Installing Honeydo ${mode} dependencies...`);
mustRun("npm", ["ci"]);
mustRun("npm", ["run", "prisma:generate"]);

if (mode === "release") {
  mustRun("npm", ["run", "build:source"]);
  mustRun("npm", ["run", "prisma:validate"]);
}

console.log(`Honeydo ${mode} install completed.`);
