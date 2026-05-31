import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pathFromRoot, reportsDir, run, table, writeReport } from "./lib.mjs";

async function readReport(name) {
  const file = join(reportsDir, `${name}.json`);
  if (!existsSync(file)) return null;
  return JSON.parse(await readFile(file, "utf8"));
}

const discovery = await readReport("repo-discovery");
const environment = await readReport("environment");
const productGuard = await readReport("product-guard");
const agentGuard = await readReport("agent-boundary-guard");
const agentContracts = await readReport("agent-contract-tests");
const helmLint = await readReport("helm-lint");
const smoke = await readReport("preview-smoke");
const gitStatus = run("git", ["status", "--short"]);

const report = {
  generatedAt: new Date().toISOString(),
  discovery,
  environment,
  productGuard,
  agentGuard,
  agentContracts,
  helmLint,
  previewSmoke: smoke,
  git: { clean: gitStatus.stdout.length === 0, status: gitStatus.stdout },
  openGaps: [
    "Agent write flows still need deeper provider-backed reasoning beyond the current deterministic intent parser.",
    "Provider-backed embeddings and pgvector index tuning are not yet wired beyond the deterministic local embedding MVP.",
    "Council chat is still scaffolded beyond skill loading/disclaimer.",
    "Helm chart is linted but still a deployment skeleton; preview uses local dev services plus Docker Compose dependencies.",
    "Full Playwright E2E is not yet installed; preview smoke is HTTP-level.",
  ],
};

const agentPackages = discovery?.agentPackages?.length ? discovery.agentPackages.join("<br>") : "missing";

const redLines = [
  ["Default route is Todos", productGuard?.routes?.defaultRouteOk ? "pass" : "unknown", "reports/ci/product-guard.md"],
  ["No forbidden ordinary routes", productGuard?.status === "pass" ? "pass" : "unknown", "reports/ci/product-guard.md"],
  ["Agent write requires ActionPlan", agentGuard?.checks?.["ActionPlan required"] ?? "unknown", "reports/ci/agent-boundary-guard.md"],
  ["Agent denied direct tools", agentGuard?.checks?.["No direct write tools"] ?? "unknown", "reports/ci/agent-boundary-guard.md"],
  ["Council no Todo write", agentGuard?.checks?.["Council no-write"] ?? "unknown", "reports/ci/agent-boundary-guard.md"],
  ["Agent contract smoke", agentContracts?.status ?? "unknown", "reports/ci/agent-contract-tests.md"],
  ["Helm chart lint", helmLint?.status ?? "unknown", "reports/ci/helm-lint.md"],
];

const routes = ["/", "/todos", "/agent", "/council", "/docs", "/settings", "/dashboard", "/candidates", "/reviews", "/harness", "/packages"];
const routeRows = routes.map((route) => {
  const expected = ["/", "/todos", "/agent", "/council", "/docs", "/settings"].includes(route) ? "yes" : "no";
  const actual = productGuard?.routes?.appRoutes?.includes(route) || (route === "/" && productGuard?.routes?.defaultRouteOk) ? "yes" : "no";
  const status = expected === actual ? "pass" : "fail";
  return [route, expected, actual, status];
});

const markdown = `# Honeydo Implementation Report

Generated: ${report.generatedAt}

## 1. Repo Discovery

${table(["Item", "Value"], [
  ["Package manager", discovery?.packageManager ?? "unknown"],
  ["Workspace", discovery?.workspace?.type ?? "unknown"],
  ["Web app", discovery?.apps?.web ?? "missing"],
  ["API app", discovery?.apps?.api ?? "missing"],
  ["Worker", discovery?.apps?.worker ?? "missing"],
  ["Agent packages", agentPackages],
  ["Deployment", `compose=${discovery?.deployment?.dockerCompose ?? "missing"}; helm=${discovery?.deployment?.helmChart ?? "missing"}`],
])}

## 2. Product Routes

${table(["Route", "Expected", "Actual", "Status"], routeRows)}

## 3. Product Components

${productGuard?.componentMap ? table(["Component", "Mapped File"], Object.entries(productGuard.componentMap)) : "Run `npm run ci:product` to generate component map."}

## 4. Product Red Lines

${table(["Red Line", "Status", "Evidence"], redLines)}

## 5. Environment

${environment?.checks ? table(["Tool", "Status", "Output"], environment.checks.map((check) => [check.name, check.status, check.output])) : "Run `npm run ci:doctor` to generate environment report."}

## 6. Local Preview

${smoke?.checks ? table(["Service/Route", "Status", "URL"], smoke.checks.map((check) => [check.name, check.status, check.url])) : "Run `npm run preview:smoke` after `npm run preview:up`."}

## 7. Open Gaps

${report.openGaps.map((gap) => `- ${gap}`).join("\n")}

## 8. Git Working Tree

${report.git.clean ? "Clean" : `Not clean:\n\n\`\`\`text\n${report.git.status}\n\`\`\``}
`;

await writeReport("implementation-report", report, markdown);
console.log(`Implementation report written to ${pathFromRoot("reports/ci/implementation-report.md")}`);
