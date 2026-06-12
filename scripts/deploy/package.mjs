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
  const track = packageMode === "release"
    ? {
        title: "Honeydo Release Package Quickstart",
        install: "sh ./install-release.sh",
        validate: "sh ./deploy-release-config.sh",
        build: "sh ./deploy-release-build.sh",
        start: "sh ./deploy-release-up.sh",
        stop: "sh ./deploy-release-down.sh",
      }
    : {
        title: "Honeydo Development Package Quickstart",
        install: "sh ./install-development.sh",
        validate: "sh ./deploy-development-config.sh",
        build: null,
        start: "sh ./deploy-development-up.sh",
        stop: "sh ./deploy-development-down.sh",
      };

  const quickstartCicd = `# ${track.title}: CI/CD and Packaging\n\nThis package contains the full CI/CD and packaging guide at [docs/user/cicd.md](./docs/user/cicd.md).\n\nUseful package metadata is available in [HONEYDO-PACKAGE.json](./HONEYDO-PACKAGE.json).\n\nCommon commands:\n\n\`\`\`bash\n${track.install}\n${track.validate}\n${track.build ? `${track.build}\n` : ""}${track.start}\n${track.stop}\n\`\`\`\n\nFor operational deployment steps, see [QUICKSTART-DEPLOYMENT.md](./QUICKSTART-DEPLOYMENT.md) and [docs/user/operations-manual.md](./docs/user/operations-manual.md).\n`;

  const quickstartDeployment = `# ${track.title}: Deployment\n\nStart with the full operations manual: [docs/user/operations-manual.md](./docs/user/operations-manual.md).\n\nDeployment baseline details are documented in [docs/user/deployment.md](./docs/user/deployment.md).\n\nManual ${packageMode} flow:\n\n\`\`\`bash\ncp .env.example .env\n${track.install}\n${track.validate}\n${track.build ? `${track.build}\n` : ""}${track.start}\n\`\`\`\n\nStop Honeydo with:\n\n\`\`\`bash\n${track.stop}\n\`\`\`\n\nFor Windows, use the matching root-level \`.cmd\` scripts.\n`;

  await writeFile(join(stagingPath, "QUICKSTART-CICD.md"), quickstartCicd, "utf8");
  await writeFile(join(stagingPath, "QUICKSTART-DEPLOYMENT.md"), quickstartDeployment, "utf8");
}

async function writePackageMetadata(stagingPath, metadata) {
  const deployment = metadata.mode === "release"
    ? {
        install: "npm run install:release",
        validateConfig: "npm run deploy:release:config",
        buildImages: "npm run deploy:release:build",
        start: "npm run deploy:release:up",
        status: "npm run deploy:release:status",
        logs: "npm run deploy:release:logs",
        stop: "npm run deploy:release:down",
      }
    : {
        install: "npm run install:development",
        validateConfig: "npm run deploy:development:config",
        start: "npm run deploy:development:up",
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
        ["deploy-release-down.cmd", "@echo off\r\nnpm run deploy:release:down\r\n"],
        ["install-release.sh", "#!/usr/bin/env sh\nset -eu\nnpm run install:release\n"],
        ["deploy-release-config.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:release:config\n"],
        ["deploy-release-build.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:release:build\n"],
        ["deploy-release-up.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:release:up\n"],
        ["deploy-release-down.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:release:down\n"],
      ]
    : [
        ["install-development.cmd", "@echo off\r\nnpm run install:development\r\n"],
        ["deploy-development-config.cmd", "@echo off\r\nnpm run deploy:development:config\r\n"],
        ["deploy-development-up.cmd", "@echo off\r\nnpm run deploy:development:up\r\n"],
        ["deploy-development-down.cmd", "@echo off\r\nnpm run deploy:development:down\r\n"],
        ["install-development.sh", "#!/usr/bin/env sh\nset -eu\nnpm run install:development\n"],
        ["deploy-development-config.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:development:config\n"],
        ["deploy-development-up.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:development:up\n"],
        ["deploy-development-down.sh", "#!/usr/bin/env sh\nset -eu\nnpm run deploy:development:down\n"],
      ];
  for (const [fileName, content] of scripts) {
    const scriptPath = join(stagingPath, fileName);
    await writeFile(scriptPath, content, "utf8");
    if (fileName.endsWith(".sh")) await chmod(scriptPath, 0o755);
  }
}
