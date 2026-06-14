import { existsSync } from "node:fs";
import { cp, readFile, readdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { copyFileIfExists, ensureDir, mustRun, pathFromRoot, readJson, relativeToRoot, removeIfExists, run } from "./lib.mjs";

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
const releaseDirectories = ["apps", "packages", "agent", "scripts/deploy"];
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
const releaseFiles = [...commonFiles, "scripts/build.mjs", "scripts/deploy.mjs", "scripts/clean.mjs"];

const directories = mode === "release" ? releaseDirectories : developmentDirectories;
const files = mode === "release" ? releaseFiles : developmentFiles;
const packageFilter = mode === "release" ? shouldIncludeReleasePackagePath : shouldIncludePackagePath;

for (const dir of directories) await copyDirectoryIfExists(pathFromRoot(dir), join(staging, dir), packageFilter);
for (const file of files) await copyFileIfExists(pathFromRoot(file), join(staging, file));
if (mode === "release") await writeReleasePackageJson(staging, pkg);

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

For package-local manual instructions, see [HONEYDO-MANUAL.md](./HONEYDO-MANUAL.md). For operational deployment steps, see [QUICKSTART-DEPLOYMENT.md](./QUICKSTART-DEPLOYMENT.md).
`;

  const quickstartDeployment = `# ${track.title}: Deployment

Start with the package-local manual: [HONEYDO-MANUAL.md](./HONEYDO-MANUAL.md).

Full package operations manual: [HONEYDO-MANUAL.md](./HONEYDO-MANUAL.md).

Deployment baseline details are documented in [release-manifest.json](./release-manifest.json) and [HONEYDO-MANUAL.md](./HONEYDO-MANUAL.md).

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

These npm commands are the package's cross-platform product entry points.
`;

  await writeFile(join(stagingPath, "QUICKSTART-CICD.md"), quickstartCicd, "utf8");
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
- [QUICKSTART-CICD.md](./QUICKSTART-CICD.md): build/package command summary.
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
    workspaces: rootPackage.workspaces,
    scripts: {
      "build:web": rootPackage.scripts["build:web"],
      "build:repositories": rootPackage.scripts["build:repositories"],
      "build:api": rootPackage.scripts["build:api"],
      "build:worker": rootPackage.scripts["build:worker"],
      "build:source": rootPackage.scripts["build:source"],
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
      clean: rootPackage.scripts.clean,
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
| \`HONEYDO_DATABASE_MODE\` | \`managed\` uses Compose database service; \`external\` uses \`DATABASE_URL\` and skips Compose database in release mode. |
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

## ${track.build ? "9" : "8"}. Data reset

Normal deploy, restart and stop commands preserve data volumes. Data deletion is only available through the explicit data-reset command, which is dry-run by default:

\`\`\`bash
${track.dataReset}
\`\`\`

To actually delete Compose-managed data volumes, pass confirmation flags. Release reset also requires \`--backup-first\`:

\`\`\`bash
${track.dataResetConfirm}
\`\`\`

## ${track.build ? "10" : "9"}. Access Honeydo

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
{"status":"ok","service":"honeydo"}
\`\`\`

## ${track.build ? "11" : "10"}. Simple user guide

- **Todos**: create, search, update and link action items.
- **Agent**: turn rough input into candidate Todos and confirmed ActionPlans. Agent writes require user confirmation.
- **Council**: advisory chat and decision-note drafting; it does not directly modify Todos.
- **Docs**: Markdown notes, summaries and decision records linked to Todos.
- **Settings**: secondary configuration entry for priorities, types, Agent behavior and Council skills.

Package user and operations documentation is included in this manual, the quickstarts, \`release-manifest.json\`, \`CHECKSUMS.sha256\`, and \`PACKAGE-INSPECT.json\`.

## ${track.build ? "12" : "11"}. Operations command reference

Unless stated otherwise, run package commands from the extracted package root: \`${packageName}/\`.

### Services, ports and resources

| Service | Port | Data | Minimum single-host baseline |
| --- | --- | --- | --- |
| app | \`${isRelease ? "${HONEYDO_WEB_PORT:-3000}" : "3000/4000 during source dev"}\` | PostgreSQL/Redis | 1 CPU / 768MiB+ |
| postgres | \`${isRelease ? "${HONEYDO_POSTGRES_PORT:-15432}" : "15432"}\` | Docker volume or external DB | 1 CPU / 1GiB+ |
| redis | \`${isRelease ? "${HONEYDO_REDIS_PORT:-6379}" : "6379"}\` | Docker volume with AOF | 0.5 CPU / 256MiB+ |

### Configuration and secrets

Execution directory: package root.

\`\`\`bash
cp .env.example .env
\`\`\`

Put real secrets only in local/server environment values. Do not commit or package real \`.env\`, \`*.pem\`, or \`*.key\` files. Required secret-like values include app/API tokens, Waggle tokens, provider tokens and any model provider key references.

### First deployment

Execution directory: package root.

\`\`\`bash
${track.install}
${track.validate}
${track.build ? `${track.build}
` : ""}${track.start}
\`\`\`

### Local development deployment

Execution directory: repository or development package root.

\`\`\`bash
npm run deploy:development:config
npm run deploy:development:up
npm run deploy:development:down
\`\`\`

### Upgrade

Execution directory: new extracted release package root. Copy the previous \`.env\` into the new package first, then run:

\`\`\`bash
${track.validate}
${track.build ? `${track.build}
` : ""}${track.restart}
\`\`\`

The API container runs \`npm run prisma:migrate:deploy\` during release startup, so database migrations are applied as part of deployment.

### Restart, stop and logs

Execution directory: package root.

\`\`\`bash
${track.restart}
${track.stop}
${isRelease ? "npm run deploy:release:status\nnpm run deploy:release:logs" : "npm run deploy:development:status\nnpm run deploy:development:logs"}
\`\`\`

### Health, ready and doctor

Execution directory: package root for npm commands; any host shell for curl.

\`\`\`bash
${track.validate}
${isRelease ? "npm run deploy:release:status" : "npm run deploy:development:status"}
curl -f http://127.0.0.1:${isRelease ? "${HONEYDO_WEB_PORT:-3000}" : "4000"}/health
curl -f http://127.0.0.1:${isRelease ? "${HONEYDO_WEB_PORT:-3000}" : "3000"}/
\`\`\`

### Data persistence and data-preserving commands

Execution directory: package root. These commands preserve Docker volumes by default:

\`\`\`bash
${track.start}
${track.restart}
${track.stop}
\`\`\`

Release managed-mode volumes are stable: \`honeydo_release_postgres_data\` and \`honeydo_release_redis_data\`. External DB mode does not create or delete the PostgreSQL volume.

### Dangerous data deletion

Execution directory: package root. The first command is dry-run. The confirmed command permanently deletes Compose-managed data volumes after the stack is stopped.

\`\`\`bash
${track.dataReset}
${track.dataResetConfirm}
\`\`\`

Do not run ad hoc \`docker compose down -v\`, \`docker volume rm\`, database drop/truncate, or filesystem deletion commands outside this explicit flow.

### Backup and restore

Execution directory: package root. Create and verify a backup before destructive maintenance:

\`\`\`bash
docker compose -f docker-compose.release.yml exec postgres pg_dump -U honeydo -d honeydo > honeydo-backup.sql
\`\`\`

Restore into a stopped/new release stack only after confirming the target database may be overwritten:

\`\`\`bash
cat honeydo-backup.sql | docker compose -f docker-compose.release.yml exec -T postgres psql -U honeydo -d honeydo
\`\`\`

For \`HONEYDO_DATABASE_MODE=external\`, use the external database provider's backup and restore tooling instead of Compose volume commands.

### Clean reinstall

Execution directory: package root. This deletes Compose-managed data and should only be used for intentional rebuilds:

\`\`\`bash
${track.dataResetConfirm}
${track.install}
${track.validate}
${track.build ? `${track.build}
` : ""}${track.start}
\`\`\`

### Rollback

Execution directory: previous known-good release package root. Keep the previous package and backup before upgrade. If rollback is required:

\`\`\`bash
${track.stop}
# restore database backup if the failed release applied incompatible migrations
${track.validate}
${track.build ? `${track.build}
` : ""}${track.start}
\`\`\`

### Troubleshooting

- Docker unavailable: start Docker Engine/Desktop and rerun \`${track.validate}\`.
- Port conflict: change \`HONEYDO_WEB_PORT\`, \`HONEYDO_POSTGRES_PORT\`, or \`HONEYDO_REDIS_PORT\` in \`.env\`.
- API cannot reach DB: in Compose managed mode, \`DATABASE_URL\` should usually use host \`postgres\`; in external mode it must point to the external DB.
- Remote Waggle disabled: keep \`HONEYDO_WAGGLE_CREATE_RUN=false\` unless the control plane and callback URL are configured.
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
  const documentList = (await listFiles(stagingPath)).filter((file) => ["README.md", "QUICKSTART-CICD.md", "QUICKSTART-DEPLOYMENT.md", "HONEYDO-MANUAL.md", "HONEYDO-PACKAGE.json"].includes(file));
  const imageTag = process.env.HONEYDO_IMAGE_TAG ?? "local";
  const images = await Promise.all([
    imageManifest("app", `honeydo:${imageTag}`, "Dockerfile"),
  ]);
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
      allowlist: ["Dockerfile", "apps/**", "packages/**", "agent/**", "scripts/deploy/**", "docker-compose.release*.yml", "package*.json", "tsconfig.json", "prisma.config.ts", ".env.example", ".dockerignore", "*.md", "*.json", "*.sha256"],
      denylist: ["docs/development/**", "docs/product/**", "docs/project-view/**", "tests/**", "scripts/ci/**", "scripts/e2e/**", "*.pem", "*.key", ".env", "*.db", "*.sqlite", "*.bak", "*.backup", "*.dump"],
    },
  };
  await writeFile(join(stagingPath, "release-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

async function imageManifest(service, image, dockerfile) {
  const inspected = run("docker", ["image", "inspect", image]);
  if (!inspected.ok) return { service, image, dockerfile, digest: null, imageId: null, status: "unavailable-build-with-deploy-release-build" };
  try {
    const [data] = JSON.parse(inspected.stdout);
    return { service, image, dockerfile, digest: data.RepoDigests?.[0] ?? null, imageId: data.Id ?? null, status: "available" };
  } catch {
    return { service, image, dockerfile, digest: null, imageId: null, status: "inspect-parse-failed" };
  }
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
  for (const file of files) {
    const normalized = file.replaceAll("\\", "/");
    const lower = normalized.toLowerCase();
    if (/(^|\/)\.env($|\.)/.test(lower) && lower !== ".env.example") findings.push({ path: normalized, rule: "real-env-file" });
    if (/\.(pem|key|p12|pfx)$/i.test(normalized)) findings.push({ path: normalized, rule: "private-key-file" });
    if (/\.(db|sqlite|sqlite3|mv\.db)$/i.test(normalized)) findings.push({ path: normalized, rule: "local-database-file" });
    if (/\.(bak|backup|dump)$/i.test(normalized)) findings.push({ path: normalized, rule: "backup-file" });
    if (/\.sql(\.gz)?$/i.test(normalized) && !normalized.startsWith("packages/db/prisma/migrations/")) findings.push({ path: normalized, rule: "database-dump-file" });
    if (packageMode === "release" && /^(docs\/(development|product|project-view)|tests\/|scripts\/ci\/|scripts\/e2e\/)/.test(normalized)) findings.push({ path: normalized, rule: "release-denied-internal-or-development-path" });
    if (packageMode === "release" && normalized.endsWith(".md") && !isAllowedReleaseDocument(normalized)) findings.push({ path: normalized, rule: "release-denied-document" });
    if (await fileContainsPrivateKey(join(stagingPath, file))) findings.push({ path: normalized, rule: "private-key-content" });
  }
  return { status: findings.length === 0 ? "pass" : "fail", checkedAt: new Date().toISOString(), packageMode, checkedFiles: files.length, findings };
}

function isAllowedReleaseDocument(file) {
  return ["README.md", "QUICKSTART-CICD.md", "QUICKSTART-DEPLOYMENT.md", "HONEYDO-MANUAL.md"].includes(file);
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
      if (entry.isDirectory()) await walk(fullPath, relativePath);
      else if (entry.isFile()) files.push(relativePath);
    }
  }
  await walk(root);
  return files.sort();
}

async function sha256File(filePath) {
  return createHash("sha256").update(await readFile(filePath)).digest("hex");
}
