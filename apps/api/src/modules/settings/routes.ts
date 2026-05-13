import { Router, type Request, type Response } from "express";
import type { PriorityConfig, TypeConfig } from "@planbee/shared";
import type { PlanBeeStore } from "../../store/in-memory-store";

const priorities: PriorityConfig[] = [
  { code: "P1", name: "Critical", rank: 1 },
  { code: "P2", name: "High", rank: 2 },
  { code: "P3", name: "Normal", rank: 3, isDefault: true },
  { code: "P4", name: "Low", rank: 4 },
];

const types: TypeConfig[] = [
  { id: "type整理", name: "整理", sortOrder: 1 },
  { id: "type开发", name: "开发", sortOrder: 2 },
  { id: "type沟通", name: "沟通", sortOrder: 3 },
  { id: "type决策", name: "决策", sortOrder: 4 },
];

export function createSettingsRouter(_store: PlanBeeStore): Router {
  const router = Router();

  router.get("/", (_request: Request, response: Response) => {
    response.json({ priorities, types, agentBehavior: { dedupeThreshold: 0.82, writeConfirmationRequired: true } });
  });

  router.get("/priorities", (_request: Request, response: Response) => {
    response.json({ items: priorities });
  });

  router.get("/types", (_request: Request, response: Response) => {
    response.json({ items: types });
  });

  return router;
}
