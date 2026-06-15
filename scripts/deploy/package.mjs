import { existsSync, statSync } from "node:fs";
import { cp, readFile, readdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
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
const distRoot = pathFromRoot("artifacts", "packages");
const staging = join(distRoot, packageName);
const archive = join(distRoot, `${packageName}.tgz`);
const excludedPackagePathSegments = new Set([".git", "node_modules", "build", "artifacts", "reports", "runtime", ".honeydo", "dist-packages", ".honeydo-development", ".honeydo-release", ".honeydo-preview", ".honeydo-data"]);
const excludedPackagePaths = ["apps/web/dist", "dist", "dist-api", "dist-worker", "dist-repositories", "coverage", "reports", "test-results", "packages/db/src/generated"];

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

const developmentDirectories = ["apps", "packages", "agent", "infra", "scripts", "docs", "tests"];
const commonFiles = [
  "Dockerfile",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "prisma.config.ts",
  "docker-compose.release.yml",
  "docker-compose.release.external-db.yml",
  ".dockerignore",
  ".env.example",
];
const developmentFiles = [...commonFiles, "docker-compose.yml", "README.md", "playwright.config.ts"];
const releaseFiles = commonFiles.filter((file) => file !== "Dockerfile" && file !== ".dockerignore");

const directories = mode === "release" ? [] : developmentDirectories;
const files = mode === "release" ? releaseFiles : developmentFiles;
const packageFilter = mode === "release" ? shouldIncludeReleasePackagePath : shouldIncludePackagePath;

for (const dir of directories) await copyDirectoryIfExists(pathFromRoot(dir), join(staging, dir), packageFilter);
for (const file of files) await copyFileIfExists(pathFromRoot(file), join(staging, file));
if (mode === "release") {
  await copyReleaseRuntimeFiles(staging);
  await writeReleaseDockerfile(staging);
  await writeReleaseDockerignore(staging);
  await writeReleasePackageJson(staging, pkg);
}

await writeQuickstarts(staging, mode);
await writePackageReadme(staging, mode, version);
await writePackageManual(staging, mode, version);
await writePackageMetadata(staging, { mode, version, packageName });
if (mode === "release") await writeReleaseManifest(staging, { version, packageName });
const inspectResult = await inspectPackage(staging, mode);
await writeFile(join(staging, "PACKAGE-INSPECT.json"), `${JSON.stringify(inspectResult, null, 2)}\n`, "utf8");
if (inspectResult.status !== "pass") {
  console.error(`Package inspect failed: ${inspectResult.findings.map((finding) => finding.path).join(", ")}`);
  process.exit(1);
}
await writeChecksums(staging);

if (existsSync(archive)) removeIfExists(archive);
mustRun("tar", ["-czf", archive, "-C", distRoot, packageName]);
await writeFile(`${archive}.sha256`, `${await sha256File(archive)}  ${packageName}.tgz\n`, "utf8");

console.log(`Created ${archive}`);

async function copyDirectoryIfExists(source, target, filter = shouldIncludePackagePath) {
  if (!existsSync(source)) return false;
  await ensureDir(dirname(target));
  await cp(source, target, { recursive: true, force: true, verbatimSymlinks: true, filter });
  return true;
}

async function copyReleaseRuntimeFiles(stagingPath) {
  const runtimeCopyPlan = [
    ["apps/api/package.json", "apps/api/package.json"],
    ["apps/api/src", "apps/api/src"],
    ["apps/web/package.json", "apps/web/package.json"],
    ["apps/web/dist", "apps/web/dist"],
    ["packages/db/package.json", "packages/db/package.json"],
    ["packages/db/src", "packages/db/src"],
    ["packages/db/prisma", "packages/db/prisma"],
    ["packages/shared/package.json", "packages/shared/package.json"],
    ["packages/shared/src", "packages/shared/src"],
    ["agent/product-integrations/honeydo/waggle-tool-registry.sample.json", "agent/product-integrations/honeydo/waggle-tool-registry.sample.json"],
    ["scripts/deploy", "scripts/deploy"],
  ];

  for (const [source, target] of runtimeCopyPlan) {
    const sourcePath = pathFromRoot(source);
    const targetPath = join(stagingPath, target);
    if (!existsSync(sourcePath)) continue;
    if (statSync(sourcePath).isDirectory()) {
      await copyDirectoryIfExists(sourcePath, targetPath, shouldIncludeReleaseRuntimePath);
    } else {
      await copyFileIfExists(sourcePath, targetPath);
    }
  }
}

function shouldIncludeReleaseRuntimePath(sourcePath) {
  const relativePath = relativeToRoot(sourcePath);
  const segments = relativePath.split("/");
  if (relativePath === "apps/web/dist" || relativePath.startsWith("apps/web/dist/")) return true;
  if (!shouldIncludePackagePath(sourcePath)) return false;
  if (relativePath === "scripts/deploy/package.mjs") return false;
  if (relativePath.endsWith(".test.ts") || relativePath.endsWith(".test.tsx") || relativePath.endsWith(".spec.ts") || relativePath.endsWith(".spec.tsx")) return false;
  if (segments.some((segment) => ["__tests__", "test", "tests", "fixtures"].includes(segment))) return false;
  if (relativePath.endsWith(".md") && !relativePath.endsWith("README.md")) return false;
  return true;
}

async function writeReleaseDockerfile(stagingPath) {
  const content = `FROM node:22-bookworm-slim

WORKDIR /app

RUN apt-get update -y \\
  && apt-get install -y --no-install-recommends openssl \\
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json prisma.config.ts ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/api/src ./apps/api/src
COPY apps/web/package.json ./apps/web/package.json
COPY apps/web/dist ./apps/web/dist
COPY packages/db/package.json ./packages/db/package.json
COPY packages/db/src ./packages/db/src
COPY packages/db/prisma ./packages/db/prisma
COPY packages/shared/package.json ./packages/shared/package.json
COPY packages/shared/src ./packages/shared/src

RUN npm ci
RUN npm run prisma:generate

ENV NODE_ENV=production
ENV HONEYDO_APP_PORT=3000
ENV HONEYDO_WEB_DIST_DIR=/app/apps/web/dist

EXPOSE 3000

CMD ["sh", "-c", "npm run prisma:migrate:deploy && node --import tsx apps/api/src/main.ts"]
`;
  await writeFile(join(stagingPath, "Dockerfile"), content, "utf8");
}

async function writeReleaseDockerignore(stagingPath) {
  const content = `.git
node_modules
apps/*/node_modules
packages/*/node_modules
packages/db/src/generated
artifacts
reports
runtime
.honeydo
.honeydo-development
.honeydo-release
.honeydo-preview
.honeydo-data
test-results
*.log
.env*
!.env.example
`;
  await writeFile(join(stagingPath, ".dockerignore"), content, "utf8");
}

function shouldIncludePackagePath(sourcePath) {
  const relativePath = relativeToRoot(sourcePath);
  const segments = relativePath.split("/");
  if (segments.some((segment) => excludedPackagePathSegments.has(segment))) return false;
  if (segments.some((segment) => segment.startsWith(".env") && segment !== ".env.example")) return false;
  return !excludedPackagePaths.some((excludedPath) => relativePath === excludedPath || relativePath.startsWith(`${excludedPath}/`));
}

function shouldIncludeReleasePackagePath(sourcePath) {
  const relativePath = relativeToRoot(sourcePath);
  const segments = relativePath.split("/");
  if (!shouldIncludePackagePath(sourcePath)) return false;
  if (relativePath.endsWith(".md")) return false;
  if (relativePath.startsWith("scripts/ci/") || relativePath.startsWith("scripts/e2e/")) return false;
  if (relativePath === "scripts/deploy/package.mjs") return false;
  if (relativePath.startsWith("docs/") || relativePath.startsWith("tests/") || relativePath.startsWith("infra/")) return false;
  if (relativePath.includes("/evals/") || relativePath.endsWith("evals.yaml") || relativePath.endsWith(".eval.yaml")) return false;
  if (segments.some((segment) => ["__tests__", "test", "tests", "fixtures"].includes(segment))) return false;
  return true;
}

async function writeQuickstarts(stagingPath, packageMode) {
  const track = getPackageTrack(packageMode);

  const quickstartCicd = `# ${track.title}: CI/CD and Packaging

This package contains the package-local CI/CD command summary in this quickstart. The full source-tree CI/CD guide is not included in release packages.

Useful package metadata is available in [HONEYDO-PACKAGE.json](./HONEYDO-PACKAGE.json).

Common commands:

Execution directory: package root.

\`\`\`bash
${track.install}
${track.validate}
${track.build ? `${track.build}
` : ""}${track.start}
${track.restart}
${track.stop}
\`\`\`

For package-local manual instructions, see [HONEYDO-MANUAL.md](./HONEYDO-MANUAL.md). For operational deployment steps, see [QUICKSTART-DEPLOYMENT.md](./QUICKSTART-DEPLOYMENT.md).
`;

  const quickstartDeployment = `# ${track.title}: Deployment

Start with the package-local manual: [HONEYDO-MANUAL.md](./HONEYDO-MANUAL.md).

Full package operations manual: [HONEYDO-MANUAL.md](./HONEYDO-MANUAL.md).

Deployment baseline details are documented in [release-manifest.json](./release-manifest.json) and [HONEYDO-MANUAL.md](./HONEYDO-MANUAL.md).

Manual ${packageMode} flow:

Execution directory: package root.

\`\`\`bash
cp .env.example .env
${track.install}
${track.validate}
${track.build ? `${track.build}
` : ""}${track.start}
\`\`\`

Restart Honeydo with:

Execution directory: package root.

\`\`\`bash
${track.restart}
\`\`\`

Stop Honeydo with:

Execution directory: package root.

\`\`\`bash
${track.stop}
\`\`\`

These npm commands are the package's cross-platform product entry points.
`;

  if (packageMode !== "release") await writeFile(join(stagingPath, "QUICKSTART-CICD.md"), quickstartCicd, "utf8");
  await writeFile(join(stagingPath, "QUICKSTART-DEPLOYMENT.md"), quickstartDeployment, "utf8");
}

async function writePackageReadme(stagingPath, packageMode, packageVersion) {
  const title = packageMode === "release" ? "Honeydo Release Package" : "Honeydo Development Package";
  const content = `# ${title}

Package version: \`${packageVersion}\`

This package contains the files needed to ${packageMode === "release" ? "build Docker images and deploy Honeydo with Docker Compose" : "install and run a development Honeydo environment"}.

Start here:

- [HONEYDO-MANUAL.md](./HONEYDO-MANUAL.md): user and operations manual.
- [QUICKSTART-DEPLOYMENT.md](./QUICKSTART-DEPLOYMENT.md): shortest deployment path.
${packageMode === "release" ? "" : "- [QUICKSTART-CICD.md](./QUICKSTART-CICD.md): build/package command summary.\n"}
- [${packageMode === "release" ? "release-manifest.json" : "HONEYDO-PACKAGE.json"}](./${packageMode === "release" ? "release-manifest.json" : "HONEYDO-PACKAGE.json"}): machine-readable package metadata.
- [CHECKSUMS.sha256](./CHECKSUMS.sha256): package file checksums.
- [PACKAGE-INSPECT.json](./PACKAGE-INSPECT.json): package safety inspection result.
`;
  await writeFile(join(stagingPath, "README.md"), content, "utf8");
}

async function writeReleasePackageJson(stagingPath, rootPackage) {
  const releasePackage = {
    name: rootPackage.name,
    private: true,
    version: rootPackage.version,
    type: rootPackage.type,
    workspaces: ["apps/api", "apps/web", "packages/db", "packages/shared"],
    scripts: {
      build: rootPackage.scripts["deploy:release:build"],
      setup: rootPackage.scripts["install:release"],
      start: rootPackage.scripts["deploy:release:up"],
      stop: rootPackage.scripts["deploy:release:down"],
      restart: rootPackage.scripts["deploy:release:restart"],
      status: rootPackage.scripts["deploy:release:status"],
      logs: rootPackage.scripts["deploy:release:logs"],
      config: rootPackage.scripts["deploy:release:config"],
      "data:reset": rootPackage.scripts["deploy:release:data-reset"],
      "prisma:generate": rootPackage.scripts["prisma:generate"],
      "prisma:validate": rootPackage.scripts["prisma:validate"],
      "prisma:migrate:deploy": rootPackage.scripts["prisma:migrate:deploy"],
      "package:inspect": rootPackage.scripts["package:inspect"],
      postinstall: rootPackage.scripts.postinstall,
    },
    dependencies: rootPackage.dependencies,
    devDependencies: rootPackage.devDependencies,
  };
  await writeFile(join(stagingPath, "package.json"), `${JSON.stringify(releasePackage, null, 2)}\n`, "utf8");
}

async function writePackageManual(stagingPath, packageMode, packageVersion) {
  const track = getPackageTrack(packageMode);
  const isRelease = packageMode === "release";
  const packageRootLabel = isRelease ? "extracted release package root" : "repository or extracted development package root";
  const healthUrl = isRelease ? "http://127.0.0.1:${HONEYDO_WEB_PORT:-3000}/health" : "http://localhost:4000/health";
  const readyUrl = isRelease ? "http://127.0.0.1:${HONEYDO_WEB_PORT:-3000}/" : "http://localhost:3000/";
  const statusCommand = isRelease ? "npm run status" : "npm run deploy:development:status";
  const logsCommand = isRelease ? "npm run logs" : "npm run deploy:development:logs";
  const doctorDirectoryLabel = isRelease ? packageRootLabel : "repository or development package root";
  const doctorCommands = isRelease ? "npm run config\nnpm run package:inspect -- . release" : "npm run ci:doctor";
  const developmentDeploymentSection = isRelease
    ? ""
    : `
## 6. Local development deployment

Execution directory: repository or development package root.

\`\`\`bash
npm run install:development
npm run deploy:development:config
npm run deploy:development:up
npm run deploy:development:down
\`\`\`
`;
  const serviceTable = isRelease
    ? `| Service | Purpose | Default port / endpoint |
| --- | --- | --- |
| app | Honeydo Web application: UI, API, Agent Tool routes and Provider Protocol surface in one product process | \`HONEYDO_WEB_PORT\`, default \`3000\`; health: \`/health\` |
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
HONEYDO_POSTGRES_PORT=15432
HONEYDO_REDIS_PORT=6379
DATABASE_URL=postgresql://honeydo:honeydo@postgres:5432/honeydo
\`\`\`
`
    : `
Development defaults use \`DATABASE_URL=postgresql://honeydo:honeydo@localhost:15432/honeydo\`. Copy \`.env.example\` to \`.env\` before local customization.
`;
  const content = `# ${track.title}: User and Operations Manual

Package version: \`${packageVersion}\`
Package mode: \`${packageMode}\`

Honeydo is a single-user Agent Todo management Web application. It provides four ordinary user areas: **Todos / Agent / Council / Docs**.

This package manual is the release/package-local user and operations guide. Every command block states its execution directory.

## 1. User workflow summary

- **Todos**: create, search, update and link action items.
- **Agent**: turn rough input into candidate Todos and confirmed ActionPlans. Agent writes require user confirmation.
- **Council**: advisory chat and decision-note drafting; it does not directly modify Todos.
- **Docs**: Markdown notes, summaries and decision records linked to Todos.
- **Settings**: secondary configuration entry for priorities, types, Agent behavior and Council skills.

## 2. Services, ports and resource baseline

${serviceTable}

| Service | Minimum single-host baseline |
| --- | --- |
| app/API/Web | 1 CPU / 768 MiB+ |
| postgres | 1 CPU / 1 GiB+ |
| redis | 0.5 CPU / 256 MiB+ |

## 3. Configuration and secrets

Copy the example environment file before installation or deployment:

Execution directory: ${packageRootLabel}.

\`\`\`bash
cp .env.example .env
\`\`\`

On Windows:

Execution directory: ${packageRootLabel}, PowerShell.

\`\`\`powershell
Copy-Item .env.example .env
\`\`\`

Important configuration variables:

| Variable | Purpose |
| --- | --- |
| \`DATABASE_URL\` | PostgreSQL connection string. |
| \`HONEYDO_DATABASE_MODE\` | \`managed\` uses Compose database service; \`external\` uses \`DATABASE_URL\` and skips Compose database in release mode. |
| \`HONEYDO_APP_TOKEN\` | Optional product API bearer token. |
| \`HONEYDO_AGENT_TOOL_TOKEN\` | Internal Agent Tool API token. |
| \`WAGGLE_URL\` / \`WAGGLE_TOKEN\` | External Waggle control plane configuration. |
| \`HONEYDO_WAGGLE_CREATE_RUN\` | Set \`true\` only when real remote Waggle runs should be created. |
| \`HONEYDO_WAGGLE_AUTO_SETUP\` / \`HONEYDO_WAGGLE_OBSERVE_SURFACES\` | Register Honeydo Provider/install/availability through \`@crewbeelab/waggle-sdk\` and optionally inspect resolved run surfaces. |
| \`HONEYDO_WAGGLE_AGENT_ID\` | Optional package-scoped root agent id. Leave empty to let Waggle resolve the package default. |
| \`HONEYDO_WAGGLE_PROVIDER_BASE_URL\` | Honeydo Waggle Provider Protocol endpoint base URL. |
| \`HONEYDO_WAGGLE_PROVIDER_TOKEN\` / \`HONEYDO_WAGGLE_PROVIDER_AUTH_REF\` | Provider endpoint bearer token and Waggle auth ref. Local no-token Provider verification uses \`env://unused\`; non-local deployments should use \`env://...\` or \`secret://...\`. |
${releaseConfig}
Do not commit or package real \`.env\` files, tokens, private keys, database dumps or local database files.

## 4. First deployment

Execution directory: ${packageRootLabel}.

\`\`\`bash
${track.install}
${track.validate}
${track.build ? `${track.build}
` : ""}${track.start}
\`\`\`

${isRelease ? "Release startup runs `npm run prisma:migrate:deploy` in the app container before serving traffic." : "Development startup runs source Web/API/Worker processes plus dependency containers."}

## 5. Local Waggle integration

Waggle is external to Honeydo. Use Waggle Control Plane plus \`@crewbeelab/waggle-sdk\` \`^0.8.4\` so Honeydo can create session-bound runs, pass package-scoped \`agentId\` when configured, stream product-visible run events and let Waggle/PI drive the agent loop and tool execution. For local Waggle, first merge Honeydo tool definitions into the Waggle package Tool Registry seed and restart Waggle.

Execution directory: ${packageRootLabel}.

\`\`\`text
Source file: agent/product-integrations/honeydo/waggle-tool-registry.sample.json
Target file: <waggle-package-root>/config/tool-registry.sample.json
\`\`\`

Confirm Waggle health and tool loading:

Execution directory: any shell.

\`\`\`powershell
Invoke-RestMethod http://127.0.0.1:8787/waggle/v1/health
Invoke-RestMethod http://127.0.0.1:8787/waggle/v1/doctor
Invoke-RestMethod http://127.0.0.1:8787/waggle/v1/tools
\`\`\`

Enable SDK-backed Honeydo runs only after Waggle can reach Honeydo's Provider URL:

Execution directory: ${packageRootLabel}; edit \`.env\`.

\`\`\`env
WAGGLE_URL="http://127.0.0.1:8787"
HONEYDO_WAGGLE_CREATE_RUN="true"
HONEYDO_WAGGLE_GATEWAY="sdk"
HONEYDO_WAGGLE_AUTO_SETUP="true"
HONEYDO_WAGGLE_OBSERVE_SURFACES="true"
HONEYDO_WAGGLE_AGENT_ID=""
\`\`\`

Honeydo uses SDK session-run APIs and calls Waggle \`/runs/:id/execute\`; Desktop/product clients should only send, stream, approve and display. Do not implement a local Honeydo tool loop for Waggle runs.

If Honeydo release and Waggle run in separate Docker Compose projects on Docker Desktop, use the host gateway for Waggle-facing Honeydo URLs:

\`\`\`env
HONEYDO_AGENT_TOOL_API_BASE_URL="http://host.docker.internal:3000"
HONEYDO_WAGGLE_PROVIDER_BASE_URL="http://host.docker.internal:3000/waggle-provider/v1"
HONEYDO_WAGGLE_CALLBACK_BASE_URL="http://host.docker.internal:3000"
\`\`\`

${developmentDeploymentSection}

## 7. Upgrade and migration

Copy the previous \`.env\` into the new extracted package, then validate, build and restart.

Execution directory: new extracted release package root.

\`\`\`bash
${track.validate}
${track.build ? `${track.build}
` : ""}${track.restart}
\`\`\`

Manual migration validation can be run before restart.

Execution directory: ${packageRootLabel}.

\`\`\`bash
npm run prisma:validate
npm run prisma:migrate:deploy
\`\`\`

## 8. Restart, stop, status and logs

Execution directory: ${packageRootLabel}.

\`\`\`bash
${track.restart}
${track.stop}
${statusCommand}
${logsCommand}
\`\`\`

## 9. Health, ready and doctor checks

Honeydo currently exposes \`/health\`; use the Web root \`/\` as a readiness smoke until a separate \`/ready\` endpoint exists.

Execution directory: ${packageRootLabel} for npm commands; any host shell for curl.

\`\`\`bash
${track.validate}
${statusCommand}
curl -f ${healthUrl}
curl -f ${readyUrl}
\`\`\`

Doctor check:

Execution directory: ${doctorDirectoryLabel}.

\`\`\`bash
${doctorCommands}
\`\`\`

Expected health response:

\`\`\`json
{"status":"ok","service":"honeydo"}
\`\`\`

## 10. Data persistence and data-preserving commands

Normal start, restart and stop commands preserve data volumes.

Execution directory: ${packageRootLabel}.

\`\`\`bash
${track.start}
${track.restart}
${track.stop}
\`\`\`

Release managed-mode volumes are stable: \`honeydo_release_postgres_data\` and \`honeydo_release_redis_data\`. External DB mode does not create or delete the PostgreSQL volume.

## 11. Backup

Create and verify a backup before upgrade, rollback, clean reinstall or any destructive operation.

Execution directory: extracted release package root, managed DB mode.

\`\`\`bash
docker compose -f docker-compose.release.yml exec postgres pg_dump -U honeydo -d honeydo > honeydo-backup.sql
\`\`\`

For \`HONEYDO_DATABASE_MODE=external\`, use the external database provider's backup tooling instead of Compose volume commands.

## 12. Restore

Restore only into a target database that may be overwritten. In managed DB mode, start only the dependency services before importing the backup; do not start the app until after restore, because app startup runs database migrations.

Execution directory: extracted release package root, managed DB mode.

\`\`\`bash
npm run stop
docker compose -f docker-compose.release.yml up -d postgres redis
cat honeydo-backup.sql | docker compose -f docker-compose.release.yml exec -T postgres psql -U honeydo -d honeydo
npm start
\`\`\`

For \`HONEYDO_DATABASE_MODE=external\`, restore with the external database provider's tooling first, then run \`npm start\` from the extracted release package root.

## 13. Dangerous data deletion and clean reinstall

The first command is dry-run only.

Execution directory: ${packageRootLabel}.

\`\`\`bash
${track.dataReset}
\`\`\`

Dangerous command: the following command permanently deletes Compose-managed data volumes after stopping the stack. Release reset also requires \`--backup-first\`, but you must create and verify the backup yourself.

Execution directory: ${packageRootLabel}.

\`\`\`bash
${track.dataResetConfirm}
\`\`\`

Clean reinstall after intentional deletion:

Execution directory: ${packageRootLabel}.

\`\`\`bash
${track.install}
${track.validate}
${track.build ? `${track.build}
` : ""}${track.start}
\`\`\`

Do not run ad hoc \`docker compose down -v\`, \`docker volume rm\`, database drop/truncate, or filesystem deletion commands outside this explicit flow.

## 14. Rollback

Keep the previous package and backup before upgrade. If rollback is required, stop the failed release and start the previous known-good package.

Execution directory: failed release package root.

\`\`\`bash
npm run stop
\`\`\`

Execution directory: previous known-good release package root.

\`\`\`bash
${track.validate}
${track.build ? `${track.build}
` : ""}${track.start}
\`\`\`

If the failed release applied incompatible migrations, restore the pre-upgrade database backup before starting the previous package.

## 15. Troubleshooting

- Docker unavailable: start Docker Engine/Desktop and rerun config validation.
- Port conflict: change \`HONEYDO_WEB_PORT\`, \`HONEYDO_POSTGRES_PORT\`, or \`HONEYDO_REDIS_PORT\` in \`.env\`.
- API cannot reach DB: in Compose managed mode, \`DATABASE_URL\` should usually use host \`postgres\`; in external mode it must point to the external DB.
- Remote Waggle disabled: keep \`HONEYDO_WAGGLE_CREATE_RUN=false\` unless the control plane and callback URL are configured.

Execution directory: ${packageRootLabel}.

\`\`\`bash
${logsCommand}
\`\`\`

## 16. Release package document policy

Release packages must not include source \`docs/**\`, development, product, architecture, project-view or internal-only documents. Package documentation is limited to:

- \`README.md\`
- \`HONEYDO-MANUAL.md\`
- \`QUICKSTART-DEPLOYMENT.md\`
- \`HONEYDO-PACKAGE.json\`
- \`release-manifest.json\`
- \`PACKAGE-INSPECT.json\`
- \`CHECKSUMS.sha256\`
`;
  await writeFile(join(stagingPath, "HONEYDO-MANUAL.md"), content, "utf8");
}

function getPackageTrack(packageMode) {
  return packageMode === "release"
    ? {
        title: "Honeydo Release Package",
        install: "npm run setup",
        installCmd: "npm run setup",
        validate: "npm run config",
        build: "npm run build",
        start: "npm start",
        startCmd: "npm start",
        restart: "npm run restart",
        restartCmd: "npm run restart",
        stop: "npm run stop",
        stopCmd: "npm run stop",
        dataReset: "npm run data:reset",
        dataResetConfirm: "npm run data:reset -- --confirm --backup-first",
      }
    : {
        title: "Honeydo Development Package",
        install: "npm run install:development",
        installCmd: "npm run install:development",
        validate: "npm run deploy:development:config",
        build: null,
        start: "npm run deploy:development:up",
        startCmd: "npm run deploy:development:up",
        restart: "npm run deploy:development:restart",
        restartCmd: "npm run deploy:development:restart",
        stop: "npm run deploy:development:down",
        stopCmd: "npm run deploy:development:down",
        dataReset: "npm run deploy:development:data-reset",
        dataResetConfirm: "npm run deploy:development:data-reset -- --confirm",
      };
}

async function writePackageMetadata(stagingPath, metadata) {
  const deployment = metadata.mode === "release"
    ? {
        install: "npm run setup",
        validateConfig: "npm run config",
        buildImages: "npm run build",
        start: "npm start",
        restart: "npm run restart",
        status: "npm run status",
        logs: "npm run logs",
        stop: "npm run stop",
        dataResetDryRun: "npm run data:reset",
      }
    : {
        install: "npm run install:development",
        validateConfig: "npm run deploy:development:config",
        start: "npm run deploy:development:up",
        restart: "npm run deploy:development:restart",
        status: "npm run deploy:development:status",
        logs: "npm run deploy:development:logs",
        stop: "npm run deploy:development:down",
        dataResetDryRun: "npm run deploy:development:data-reset",
      };
  await writeFile(join(stagingPath, "HONEYDO-PACKAGE.json"), `${JSON.stringify({ product: "Honeydo", ...metadata, createdAt: new Date().toISOString(), deployment }, null, 2)}\n`, "utf8");
}

async function writeReleaseManifest(stagingPath, metadata) {
  const documentList = (await listFiles(stagingPath)).filter((file) => ["README.md", "QUICKSTART-DEPLOYMENT.md", "HONEYDO-MANUAL.md", "HONEYDO-PACKAGE.json"].includes(file));
  const imageTag = process.env.HONEYDO_IMAGE_TAG ?? "local";
  const images = [{ service: "app", image: `honeydo:${imageTag}`, dockerfile: "Dockerfile", status: "build-with-npm-run-build" }];
  const manifest = {
    product: "Honeydo",
    packageMode: "release",
    packageName: metadata.packageName,
    version: metadata.version,
    createdAt: new Date().toISOString(),
    compose: {
      projectNameEnv: "COMPOSE_PROJECT_NAME=honeydo-release",
      managedDatabaseFile: "docker-compose.release.yml",
      externalDatabaseFile: "docker-compose.release.external-db.yml",
      databaseModeEnv: "HONEYDO_DATABASE_MODE=managed|external",
    },
    stableVolumes: {
      postgres: "honeydo_release_postgres_data",
      redis: "honeydo_release_redis_data",
      externalDatabaseMode: "PostgreSQL volume is not created or deleted when HONEYDO_DATABASE_MODE=external",
    },
    images,
    commands: {
      install: "npm run setup",
      buildImages: "npm run build",
      deploy: "npm start",
      restart: "npm run restart",
      stop: "npm run stop",
      logs: "npm run logs",
      health: "curl -f http://127.0.0.1:${HONEYDO_WEB_PORT:-3000}/health",
      backup: "docker compose -f docker-compose.release.yml exec postgres pg_dump -U honeydo -d honeydo > honeydo-backup.sql",
      restore: "cat honeydo-backup.sql | docker compose -f docker-compose.release.yml exec -T postgres psql -U honeydo -d honeydo",
      dataResetDryRun: "npm run data:reset",
      dataResetConfirmed: "npm run data:reset -- --confirm --backup-first",
    },
    documents: [...new Set([...documentList, "release-manifest.json", "PACKAGE-INSPECT.json", "CHECKSUMS.sha256"])].sort(),
    packagePolicy: {
      allowlist: ["Dockerfile", "apps/api/package.json", "apps/api/src/**", "apps/web/package.json", "apps/web/dist/**", "packages/db/package.json", "packages/db/src/**", "packages/db/prisma/**", "packages/shared/package.json", "packages/shared/src/**", "agent/product-integrations/honeydo/waggle-tool-registry.sample.json", "scripts/deploy/{data-reset,inspect-package,install,lib,manage}.mjs", "docker-compose.release*.yml", "package*.json", "tsconfig.json", "prisma.config.ts", ".env.example", ".dockerignore", "README.md", "HONEYDO-MANUAL.md", "QUICKSTART-DEPLOYMENT.md", "HONEYDO-PACKAGE.json", "release-manifest.json", "PACKAGE-INSPECT.json", "CHECKSUMS.sha256"],
      denylist: ["docs/**", "apps/web/src/**", "apps/worker/**", "packages/repositories/**", "agent/** except agent/product-integrations/honeydo/waggle-tool-registry.sample.json", "**/*development*.md", "**/*product*.md", "**/*architecture*.md", "**/*internal*.md", "tests/**", "scripts/ci/**", "scripts/e2e/**", "scripts/deploy/package.mjs", "QUICKSTART-CICD.md", ".env", ".env.*", "*.pem", "*.key", "*.p12", "*.pfx", "*.db", "*.sqlite", "*.sqlite3", "*.bak", "*.backup", "*.dump", "*.sql", "*.sql.gz"],
    },
  };
  await writeFile(join(stagingPath, "release-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

async function writeChecksums(stagingPath) {
  const files = (await listFiles(stagingPath)).filter((file) => file !== "CHECKSUMS.sha256");
  const lines = [];
  for (const file of files.sort()) lines.push(`${await sha256File(join(stagingPath, file))}  ${file}`);
  await writeFile(join(stagingPath, "CHECKSUMS.sha256"), `${lines.join("\n")}\n`, "utf8");
}

async function inspectPackage(stagingPath, packageMode) {
  const files = await listFiles(stagingPath);
  const findings = [];
  if (packageMode === "release") {
    for (const requiredFile of requiredReleasePackageFiles()) {
      if (!files.includes(requiredFile)) findings.push({ path: requiredFile, rule: "release-required-file-missing" });
    }
  }
  for (const file of files) {
    const normalized = file.replaceAll("\\", "/");
    const lower = normalized.toLowerCase();
    if (/(^|\/)\.env($|\.)/.test(lower) && lower !== ".env.example") findings.push({ path: normalized, rule: "real-env-file" });
    if (/\.(pem|key|p12|pfx)$/i.test(normalized)) findings.push({ path: normalized, rule: "private-key-file" });
    if (/\.(db|sqlite|sqlite3|mv\.db)$/i.test(normalized)) findings.push({ path: normalized, rule: "local-database-file" });
    if (/\.(bak|backup|dump)$/i.test(normalized)) findings.push({ path: normalized, rule: "backup-file" });
    if (/\.sql(\.gz)?$/i.test(normalized) && !normalized.startsWith("packages/db/prisma/migrations/")) findings.push({ path: normalized, rule: "database-dump-file" });
    if (packageMode === "release" && !isAllowedReleasePackageFile(normalized)) findings.push({ path: normalized, rule: "release-denied-path-not-in-allowlist" });
    if (packageMode === "release" && /^docs\//.test(normalized)) findings.push({ path: normalized, rule: "release-denied-source-docs" });
    if (packageMode === "release" && /^(tests\/|scripts\/ci\/|scripts\/e2e\/|apps\/worker\/|packages\/repositories\/|infra\/)/.test(normalized)) findings.push({ path: normalized, rule: "release-denied-internal-or-development-path" });
    if (packageMode === "release" && /^apps\/web\/src\//.test(normalized)) findings.push({ path: normalized, rule: "release-denied-web-source" });
    if (packageMode === "release" && /^agent\//.test(normalized) && normalized !== "agent/product-integrations/honeydo/waggle-tool-registry.sample.json") findings.push({ path: normalized, rule: "release-denied-agent-source" });
    if (packageMode === "release" && /(\/|^)(__tests__|test|tests|fixtures)(\/|$)|\.(test|spec)\.[cm]?[jt]sx?$/i.test(normalized)) findings.push({ path: normalized, rule: "release-denied-test-or-fixture" });
    if (packageMode === "release" && /(development|product|architecture|internal|project-view).*\.md$/i.test(normalized) && !isAllowedReleaseDocument(normalized)) findings.push({ path: normalized, rule: "release-denied-internal-development-product-or-architecture-document" });
    if (packageMode === "release" && normalized.endsWith(".md") && !isAllowedReleaseDocument(normalized)) findings.push({ path: normalized, rule: "release-denied-document" });
    if (await fileContainsPrivateKey(join(stagingPath, file))) findings.push({ path: normalized, rule: "private-key-content" });
  }
  return { status: findings.length === 0 ? "pass" : "fail", checkedAt: new Date().toISOString(), packageMode, checkedFiles: files.length, findings };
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

async function fileContainsPrivateKey(filePath) {
  try {
    const content = await readFile(filePath, "utf8");
    return /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(content);
  } catch {
    return false;
  }
}

async function listFiles(root) {
  const files = [];
  async function walk(current, prefix = "") {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;
      const fullPath = join(current, entry.name);
      if (entry.isDirectory() && shouldSkipInspectGeneratedPath(relativePath)) continue;
      if (entry.isDirectory()) await walk(fullPath, relativePath);
      else if (entry.isFile()) files.push(relativePath);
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

async function sha256File(filePath) {
  return createHash("sha256").update(await readFile(filePath)).digest("hex");
}
