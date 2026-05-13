import express, { type Request, type Response } from "express";
import { createActionPlanRouter } from "./modules/action-plans/routes";
import { createAgentRouter } from "./modules/agent/routes";
import { createCouncilRouter } from "./modules/council/routes";
import { createDocsRouter } from "./modules/docs/routes";
import { createDedupeRouter } from "./modules/dedupe/routes";
import { createSettingsRouter } from "./modules/settings/routes";
import { createDevRouter } from "./modules/dev/routes";
import { createHarnessCallbacksRouter } from "./modules/harness-callbacks/routes";
import { createTodosRouter } from "./modules/todos/routes";
import { createInternalAgentToolsRouter } from "./internal-agent-tools/routes";
import { createInMemoryStore } from "./store/in-memory-store";

const app = express();
const port = Number(process.env.PLANBEE_API_PORT ?? 4000);
const store = createInMemoryStore();

app.use(express.json({ limit: "2mb" }));

app.get("/health", (_request: Request, response: Response) => {
  response.json({ status: "ok", service: "planbee-api" });
});

app.use("/api/v1/todos", createTodosRouter(store));
app.use("/api/v1/docs", createDocsRouter(store));
app.use("/api/v1/dedupe", createDedupeRouter(store));
app.use("/api/v1/agent", createAgentRouter(store));
app.use("/api/v1/agent/action-plans", createActionPlanRouter(store));
app.use("/api/v1/council", createCouncilRouter(store));
app.use("/api/v1/settings", createSettingsRouter(store));
app.use("/api/todos", createTodosRouter(store));
app.use("/api/docs", createDocsRouter(store));
app.use("/api/dedupe", createDedupeRouter(store));
app.use("/api/agent", createAgentRouter(store));
app.use("/api/agent/action-plans", createActionPlanRouter(store));
app.use("/api/council", createCouncilRouter(store));
app.use("/api/settings", createSettingsRouter(store));
app.use("/internal/agent-tools/v1", createInternalAgentToolsRouter(store));
app.use("/internal/harness-callbacks/v1", createHarnessCallbacksRouter(store));
app.use("/dev/api/v1", createDevRouter(store));

if (process.env.NODE_ENV !== "test") {
  app.listen(port, () => {
    console.log(`PlanBee API listening on http://localhost:${port}`);
  });
}

export { app };
