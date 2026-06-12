import { existsSync } from "node:fs";
import { chmod, cp, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { copyFileIfExists, ensureDir, mustRun, pathFromRoot, readJson, relativeToRoot, removeIfExists } from "./lib.mjs";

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
const excludedPackagePathSegments = new Set([".git", "node_modules", "dist-packages", ".honeydo-development", ".honeydo-release", ".honeydo-preview", ".honeydo-data"]);
const excludedPackagePaths = ["apps/web/dist", "dist-api", "dist-worker", "coverage", "reports", "test-results", "packages/db/src/generated"];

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

for (const dir of directories) await copyDirectoryIfExists(pathFromRoot(dir), join(staging, dir));
for (const file of files) await copyFileIfExists(pathFromRoot(file), join(staging, file));

await writeQuickstarts(staging, mode);
await writePackageManual(staging, mode, version);
await writePackageMetadata(staging, { mode, version, packageName });
await writeManualScripts(staging, mode);

if (existsSync(archive)) removeIfExists(archive);
mustRun("tar", ["-czf", archive, "-C", distRoot, packageName]);

console.log(`Created ${archive}`);

async function copyDirectoryIfExists(source, target) {
  if (!existsSync(source)) return false;
  await ensureDir(dirname(target));
  await cp(source, target, { recursive: true, force: true, verbatimSymlinks: true, filter: shouldIncludePackagePath });
  return true;
}

function shouldIncludePackagePath(sourcePath) {
  const relativePath = relativeToRoot(sourcePath);
  const segments = relativePath.split("/");
  if (segments.some((segment) => excludedPackagePathSegments.has(segment))) return false;
  if (segments.some((segment) => segment.startsWith(".env") && segment !== ".env.example")) return false;
  return !excludedPackagePaths.some((excludedPath) => relativePath === excludedPath || relativePath.startsWith(`${excludedPath}/`));
}

async function writeQuickstarts(stagingPath, packageMode) {
  const track = getPackageTrack(packageMode);

  const quickstartCicd = `# ${track.title}: CI/CD and Packaging

This package contains the full CI/CD and packaging guide at [docs/user/cicd.md](./docs/user/cicd.md).

Useful package metadata is available in [HONEYDO-PACKAGE.json](./HONEYDO-PACKAGE.json).

Common commands:

\`\`\`bash
${track.install}
${track.validate}
${track.build ? `${track.build}
` : ""}${track.start}
${track.restart}
${track.stop}
\`\`\`

For package-local manual instructions, see [HONEYDO-MANUAL.md](./HONEYDO-MANUAL.md). For full operational deployment steps, see [QUICKSTART-DEPLOYMENT.md](./QUICKSTART-DEPLOYMENT.md) and [docs/user/operations-manual.md](./docs/user/operations-manual.md).
`;

  const quickstartDeployment = `# ${track.title}: Deployment

Start with the package-local manual: [HONEYDO-MANUAL.md](./HONEYDO-MANUAL.md).

Full operations manual: [docs/user/operations-manual.md](./docs/user/operations-manual.md).

Deployment baseline details are documented in [docs/user/deployment.md](./docs/user/deployment.md).

Manual ${packageMode} flow:

\`\`\`bash
cp .env.example .env
${track.install}
${track.validate}
${track.build ? `${track.build}
` : ""}${track.start}
\`\`\`

Restart Honeydo with:

\`\`\`bash
${track.restart}
\`\`\`

Stop Honeydo with:

\`\`\`bash
${track.stop}
\`\`\`

For Windows, use the matching root-level \`.cmd\` scripts.
`;

  await writeFile(join(stagingPath, "QUICKSTART-CICD.md"), quickstartCicd, "utf8");
  await writeFile(join(stagingPath, "QUICKSTART-DEPLOYMENT.md"), quickstartDeployment, "utf8");
}

async function writePackageManual(stagingPath, packageMode, packageVersion) {
  const track = getPackageTrack(packageMode);
  const isRelease = packageMode === "release";
  const serviceTable = isRelease
    ? `| Service | Purpose | Default port / endpoint |
| --- | --- | --- |
| web | Honeydo Web UI served by nginx | \`HONEYDO_WEB_PORT\`, default \`3000\` |
| api | Honeydo Fastify API and Provider Protocol routes | \`HONEYDO_API_PORT\`, default \`4000\`; health: \`/health\` |
| worker | Honeydo async worker boundary | no public port |
| postgres | PostgreSQL/pgvector data store | \`HONEYDO_POSTGRES_PORT\`, default \`15432\` -> container \`5432\` |
| redis | Queue/cache dependency | \`HONEYDO_REDIS_PORT\`, default \`6379\` -> container \`6379\` |`
    : `| Service | Purpose | Default port / endpoint |
| --- | --- | --- |
| web | Vite development Web UI | \`http://localhost:3000\` |
| api | Honeydo Fastify API | \`http://localhost:4000\`; health: \`/health\` |
| worker | Honeydo worker scaffold | no public port |
| postgres | PostgreSQL/pgvector dependency container | host \`15432\` -> container \`5432\` |
| redis | Redis dependency container | host \`6379\` -> container \`6379\`; if Windows reserves this port, use a Compose override or change the host port. |`;
  const releaseConfig = isRelease
    ? `
Release port variables can be set in \`.env\`:

\`\`\`env
HONEYDO_WEB_PORT=3000
HONEYDO_API_PORT=4000
HONEYDO_POSTGRES_PORT=15432
HONEYDO_REDIS_PORT=6379
DATABASE_URL=postgresql://honeydo:honeydo@postgres:5432/honeydo
\`\`\`
`
    : `
Development defaults use \`DATABASE_URL=postgresql://honeydo:honeydo@localhost:15432/honeydo\`. Copy \`.env.example\` to \`.env\` before local customization.
`;
  const content = `# ${track.title}: Manual

Package version: \`${packageVersion}\`
Package mode: \`${packageMode}\`

Honeydo is a single-user Agent Todo management Web application. It provides four ordinary user areas: **Todos / Agent / Council / Docs**.

## 1. Configuration

Copy the example environment file before installation or deployment:

\`\`\`bash
cp .env.example .env
\`\`\`

On Windows:

\`\`\`powershell
Copy-Item .env.example .env
\`\`\`

Important configuration variables:

| Variable | Purpose |
| --- | --- |
| \`DATABASE_URL\` | PostgreSQL connection string. |
| \`HONEYDO_APP_TOKEN\` | Optional product API bearer token. |
| \`HONEYDO_AGENT_TOOL_TOKEN\` | Internal Agent Tool API token. |
| \`WAGGLE_URL\` / \`WAGGLE_TOKEN\` | External Waggle control plane configuration. |
| \`HONEYDO_WAGGLE_CREATE_RUN\` | Set \`true\` only when real remote Waggle runs should be created. |
| \`HONEYDO_WAGGLE_PROVIDER_BASE_URL\` | Honeydo Waggle Provider Protocol endpoint base URL. |
| \`HONEYDO_WAGGLE_PROVIDER_TOKEN\` | Provider endpoint bearer token for non-local deployments. |
${releaseConfig}
Do not commit real \`.env\` files or tokens.

## 2. Services and ports

${serviceTable}

## 3. Install

Linux/macOS shell:

\`\`\`bash
${track.install}
\`\`\`

Windows command prompt:

\`\`\`cmd
${track.installCmd}
\`\`\`

## 4. Validate configuration

\`\`\`bash
${track.validate}
\`\`\`

${track.build ? `## 5. Build release images

\`\`\`bash
${track.build}
\`\`\`

## 6. Start` : "## 5. Start"}

\`\`\`bash
${track.start}
\`\`\`

Windows command prompt:

\`\`\`cmd
${track.startCmd}
\`\`\`

## ${track.build ? "7" : "6"}. Restart

\`\`\`bash
${track.restart}
\`\`\`

Windows command prompt:

\`\`\`cmd
${track.restartCmd}
\`\`\`

## ${track.build ? "8" : "7"}. Stop

\`\`\`bash
${track.stop}
\`\`\`

Windows command prompt:

\`\`\`cmd
${track.stopCmd}
\`\`\`

## ${track.build ? "9" : "8"}. Access Honeydo

Open the Web UI:

\`\`\`text
http://localhost:3000
\`\`\`

Check API health:

\`\`\`text
http://localhost:4000/health
\`\`\`

Expected health response:

\`\`\`json
{"status":"ok","service":"honeydo-api"}
\`\`\`

## ${track.build ? "10" : "9"}. Simple user guide

- **Todos**: create, search, update and link action items.
- **Agent**: turn rough input into candidate Todos and confirmed ActionPlans. Agent writes require user confirmation.
- **Council**: advisory chat and decision-note drafting; it does not directly modify Todos.
- **Docs**: Markdown notes, summaries and decision records linked to Todos.
- **Settings**: secondary configuration entry for priorities, types, Agent behavior and Council skills.

Full manuals are included under [docs/user](./docs/user/README.md).
`;
  await writeFile(join(stagingPath, "HONEYDO-MANUAL.md"), content, "utf8");
}

function getPackageTrack(packageMode) {
  return packageMode === "release"
    ? {
        title: "Honeydo Release Package",
        install: "sh ./install-release.sh",
        installCmd: "install-release.cmd",
        validate: "sh ./deploy-release-config.sh",
        build: "sh ./deploy-release-build.sh",
        start: "sh ./deploy-release-up.sh",
        startCmd: "deploy-release-up.cmd",
        restart: "sh ./deploy-release-restart.sh",
        restartCmd: "deploy-release-restart.cmd",
        stop: "sh ./deploy-release-down.sh",
        stopCmd: "deploy-release-down.cmd",
      }
    : {
        title: "Honeydo Development Package",
        install: "sh ./install-development.sh",
        installCmd: "install-development.cmd",
        validate: "sh ./deploy-development-config.sh",
        build: null,
        start: "sh ./deploy-development-up.sh",
        startCmd: "deploy-development-up.cmd",
        restart: "sh ./deploy-development-restart.sh",
        restartCmd: "deploy-development-restart.cmd",
        stop: "sh ./deploy-development-down.sh",
        stopCmd: "deploy-development-down.cmd",
      };
}

async function writePackageMetadata(stagingPath, metadata) {
  const deployment = metadata.mode === "release"
    ? {
        install: "npm run install:release",
        validateConfig: "npm run deploy:release:config",
        buildImages: "npm run deploy:release:build",
        start: "npm run deploy:release:up",
        restart: "npm run deploy:release:restart",
        status: "npm run deploy:release:status",
        logs: "npm run deploy:release:logs",
        stop: "npm run deploy:release:down",
      }
    : {
        install: "npm run install:development",
        validateConfig: "npm run deploy:development:config",
        start: "npm run deploy:development:up",
        restart: "npm run deploy:development:restart",
        status: "npm run deploy:development:status",
        logs: "npm run deploy:development:logs",
        stop: "npm run deploy:development:down",
      };
  await writeFile(join(stagingPath, "HONEYDO-PACKAGE.json"), `${JSON.stringify({ product: "Honeydo", ...metadata, createdAt: new Date().toISOString(), deployment }, null, 2)}\n`, "utf8");
}

async function writeManualScripts(stagingPath, packageMode) {
  const scripts = packageMode === "release"
    ? [
        ["install-release.cmd", "@echo off\r\nnpm run install:release\r\n"],
        ["deploy-release-config.cmd", "@echo off\r\nnpm run deploy:release:config\r\n"],
        ["deploy-release-build.cmd", "@echo off\r\nnpm run deploy:release:build\r\n"],
        ["deploy-release-up.cmd", "@echo off\r\nnpm run deploy:release:up\r\n"],
        ["deploy-release-restart.cmd", "@echo off\r\nnpm run deploy:release:restart\r\n"],
        ["deploy-release-down.cmd", "@echo off\r\nnpm run deploy:release:down\r\n"],
        ["install-release.sh", "#!/usr/bin/env sh\nset -eu\nnpm run install:release\n"],
        ["deploy-release-config.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:release:config\n"],
        ["deploy-release-build.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:release:build\n"],
        ["deploy-release-up.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:release:up\n"],
        ["deploy-release-restart.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:release:restart\n"],
        ["deploy-release-down.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:release:down\n"],
      ]
    : [
        ["install-development.cmd", "@echo off\r\nnpm run install:development\r\n"],
        ["deploy-development-config.cmd", "@echo off\r\nnpm run deploy:development:config\r\n"],
        ["deploy-development-up.cmd", "@echo off\r\nnpm run deploy:development:up\r\n"],
        ["deploy-development-restart.cmd", "@echo off\r\nnpm run deploy:development:restart\r\n"],
        ["deploy-development-down.cmd", "@echo off\r\nnpm run deploy:development:down\r\n"],
        ["install-development.sh", "#!/usr/bin/env sh\nset -eu\nnpm run install:development\n"],
        ["deploy-development-config.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:development:config\n"],
        ["deploy-development-up.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:development:up\n"],
        ["deploy-development-restart.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:development:restart\n"],
        ["deploy-development-down.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:development:down\n"],
      ];
  for (const [fileName, content] of scripts) {
    const scriptPath = join(stagingPath, fileName);
    await writeFile(scriptPath, content, "utf8");
    if (fileName.endsWith(".sh")) await chmod(scriptPath, 0o755);
  }
}
