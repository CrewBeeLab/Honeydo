import type { AgentPackageProviderRequirement, JsonObject, RunProviderRequest } from "@crewbeelab/waggle-sdk/contracts";
import type { HoneydoWaggleAgentPackageId } from "../integrations/waggle.client";

export const HONEYDO_WAGGLE_PROVIDER_ID = "honeydo" as const;
export const HONEYDO_WAGGLE_PROVIDER_VERSION = "0.3.0" as const;
export const HONEYDO_WAGGLE_PROVIDER_PROTOCOL_VERSION = "waggle.provider.v0.2" as const;

export const HONEYDO_TODO_REVIEW_BRIDGE = "honeydo.todo_delta_review_card" as const;
export const HONEYDO_DOC_SAVE_REVIEW_BRIDGE = "honeydo.doc_save_review_card" as const;

export interface HoneydoAgentPackageProviderSurface {
  packageId: HoneydoWaggleAgentPackageId;
  requiredTools: readonly string[];
  optionalTools: readonly string[];
  requiredContexts: readonly string[];
  optionalContexts: readonly string[];
  requiredCallbacks: readonly string[];
  optionalCallbacks: readonly string[];
  requiredConfirmationBridges: readonly string[];
  optionalConfirmationBridges: readonly string[];
  userVisibleCapabilitySummary: string;
}

export type HoneydoRunModelCredential =
  | { type: "secret_ref"; secretRef: string }
  | { type: "env_ref"; envKey: string }
  | { type: "inline_api_key"; apiKey: string; persist: false; ttlSeconds?: number };

export interface HoneydoRunModelRequest extends JsonObject {
  providerId: string;
  modelId: string;
  smallModelId?: string;
  baseUrl?: string;
  settings?: JsonObject;
  credential?: HoneydoRunModelCredential;
  reason?: string;
}

const surfaces: Record<HoneydoWaggleAgentPackageId, HoneydoAgentPackageProviderSurface> = {
  "honeydo.todo-manager": {
    packageId: "honeydo.todo-manager",
    requiredTools: ["honeydo.todos.search", "honeydo.todos.get", "honeydo.settings.get_taxonomy", "honeydo.todos.build_candidate", "honeydo.dedupe.check", "honeydo.action_plans.create"],
    optionalTools: ["honeydo.docs.draft_from_chat"],
    requiredContexts: ["honeydo.current_todos_snapshot", "honeydo.workspace_settings"],
    optionalContexts: ["honeydo.recent_docs_refs"],
    requiredCallbacks: ["business_effect.proposed", "confirmation.requested"],
    optionalCallbacks: ["evidence.ready", "message.completed"],
    requiredConfirmationBridges: [HONEYDO_TODO_REVIEW_BRIDGE],
    optionalConfirmationBridges: [],
    userVisibleCapabilitySummary: "可整理、查重并提出待确认的 Todo 变更。",
  },
  "honeydo.decision-council": {
    packageId: "honeydo.decision-council",
    requiredTools: ["honeydo.todos.search", "honeydo.docs.draft_decision_note"],
    optionalTools: ["honeydo.docs.propose_link_todos"],
    requiredContexts: ["honeydo.current_todos_snapshot", "honeydo.workspace_settings"],
    optionalContexts: ["honeydo.decision_notes_refs", "honeydo.recent_docs_refs"],
    requiredCallbacks: ["message.completed", "artifact.created"],
    optionalCallbacks: ["business_effect.proposed", "evidence.ready"],
    requiredConfirmationBridges: [HONEYDO_DOC_SAVE_REVIEW_BRIDGE],
    optionalConfirmationBridges: [],
    userVisibleCapabilitySummary: "可分析决策上下文并生成待确认的决策文档草稿。",
  },
  "honeydo.docs-assistant": {
    packageId: "honeydo.docs-assistant",
    requiredTools: ["honeydo.docs.draft_from_chat", "honeydo.docs.propose_link_todos"],
    optionalTools: ["honeydo.todos.search"],
    requiredContexts: ["honeydo.recent_docs_refs", "honeydo.workspace_settings"],
    optionalContexts: ["honeydo.current_todos_snapshot"],
    requiredCallbacks: ["artifact.created", "business_effect.proposed"],
    optionalCallbacks: ["evidence.ready"],
    requiredConfirmationBridges: [HONEYDO_DOC_SAVE_REVIEW_BRIDGE],
    optionalConfirmationBridges: [],
    userVisibleCapabilitySummary: "可生成 Markdown 草稿并提出待确认的文档保存/关联建议。",
  },
  "honeydo.chat-assistant": {
    packageId: "honeydo.chat-assistant",
    requiredTools: ["honeydo.todos.search", "honeydo.todos.get", "honeydo.settings.get_taxonomy"],
    optionalTools: ["honeydo.docs.draft_from_chat"],
    requiredContexts: ["honeydo.workspace_settings"],
    optionalContexts: ["honeydo.current_todos_snapshot", "honeydo.recent_docs_refs"],
    requiredCallbacks: ["message.completed"],
    optionalCallbacks: ["artifact.created", "evidence.ready"],
    requiredConfirmationBridges: [],
    optionalConfirmationBridges: [HONEYDO_TODO_REVIEW_BRIDGE, HONEYDO_DOC_SAVE_REVIEW_BRIDGE],
    userVisibleCapabilitySummary: "可回答工作台问题，并在需要时生成非直接写库的草稿建议。",
  },
};

export function getHoneydoProviderSurface(agentPackageId: string): HoneydoAgentPackageProviderSurface | undefined {
  return isHoneydoAgentPackageId(agentPackageId) ? surfaces[agentPackageId] : undefined;
}

export function getHoneydoProviderRequirement(agentPackageId: HoneydoWaggleAgentPackageId): AgentPackageProviderRequirement {
  const surface = surfaces[agentPackageId];
  return {
    agentPackageId,
    version: "0.3.0",
    requiredTools: surface.requiredTools,
    optionalTools: surface.optionalTools,
    requiredContexts: surface.requiredContexts,
    optionalContexts: surface.optionalContexts,
    requiredCallbacks: surface.requiredCallbacks,
    optionalCallbacks: surface.optionalCallbacks,
    requiredConfirmationBridges: surface.requiredConfirmationBridges,
    optionalConfirmationBridges: surface.optionalConfirmationBridges,
    businessEffects: { mode: "proposal_only", confirmationOwner: "product" },
  };
}

export function buildHoneydoRunProviderRequest(agentPackageId: HoneydoWaggleAgentPackageId, contextHints: JsonObject = {}): RunProviderRequest {
  const surface = surfaces[agentPackageId];
  return {
    requestedTools: surface.optionalTools,
    requestedContexts: surface.optionalContexts,
    requestedCallbacks: surface.optionalCallbacks,
    requestedConfirmationBridge: surface.optionalConfirmationBridges[0],
    contextHints,
    businessEffectHints: { mode: "proposal_only", confirmationOwner: "product", exposeToolNameToUser: false },
    reason: "Honeydo Product Mode run: optional capabilities only; required capabilities come from AgentPackageProviderRequirement.",
  };
}

export function buildHoneydoRunModelRequestFromEnv(): HoneydoRunModelRequest | undefined {
  const providerId = process.env.HONEYDO_WAGGLE_MODEL_PROVIDER_ID;
  const modelId = process.env.HONEYDO_WAGGLE_MODEL_ID;
  if (!providerId || !modelId) return undefined;

  const settings = compactJsonObject({
    reasoningEffort: process.env.HONEYDO_WAGGLE_MODEL_REASONING_EFFORT,
    maxOutputTokens: parseOptionalInteger(process.env.HONEYDO_WAGGLE_MODEL_MAX_OUTPUT_TOKENS),
  });
  const credential = buildModelCredentialFromEnv();
  return {
    providerId,
    modelId,
    ...compactJsonObject({
      smallModelId: process.env.HONEYDO_WAGGLE_SMALL_MODEL_ID,
      baseUrl: process.env.HONEYDO_WAGGLE_MODEL_BASE_URL,
      settings: Object.keys(settings).length ? settings : undefined,
      credential,
      reason: "Honeydo Product Mode run-scoped model request.",
    }),
  };
}

export function isHoneydoCapabilityDeclared(agentPackageId: string, capability: string, kind: "tool" | "context" | "callback" | "confirmation"): boolean {
  const surface = getHoneydoProviderSurface(agentPackageId);
  if (!surface) return false;
  const values = kind === "tool"
    ? [...surface.requiredTools, ...surface.optionalTools]
    : kind === "context"
      ? [...surface.requiredContexts, ...surface.optionalContexts]
      : kind === "callback"
        ? [...surface.requiredCallbacks, ...surface.optionalCallbacks]
        : [...surface.requiredConfirmationBridges, ...surface.optionalConfirmationBridges];
  return values.includes(capability);
}

export function isHoneydoOptionalCapabilityDeclared(agentPackageId: string, capability: string, kind: "tool" | "context" | "callback" | "confirmation"): boolean {
  const surface = getHoneydoProviderSurface(agentPackageId);
  if (!surface) return false;
  const values = kind === "tool"
    ? surface.optionalTools
    : kind === "context"
      ? surface.optionalContexts
      : kind === "callback"
        ? surface.optionalCallbacks
        : surface.optionalConfirmationBridges;
  return values.includes(capability);
}

export function isHoneydoAgentPackageId(value: string): value is HoneydoWaggleAgentPackageId {
  return value === "honeydo.todo-manager" || value === "honeydo.decision-council" || value === "honeydo.docs-assistant" || value === "honeydo.chat-assistant";
}

function buildModelCredentialFromEnv(): HoneydoRunModelCredential | undefined {
  if (process.env.HONEYDO_WAGGLE_MODEL_SECRET_REF) return { type: "secret_ref", secretRef: process.env.HONEYDO_WAGGLE_MODEL_SECRET_REF };
  if (process.env.HONEYDO_WAGGLE_MODEL_API_KEY_ENV) return { type: "env_ref", envKey: process.env.HONEYDO_WAGGLE_MODEL_API_KEY_ENV };
  const inlineKey = process.env.HONEYDO_WAGGLE_MODEL_API_KEY ?? process.env.HONEYDO_USER_MODEL_KEY;
  if (!inlineKey) return undefined;
  return { type: "inline_api_key", apiKey: inlineKey, persist: false, ttlSeconds: parseOptionalInteger(process.env.HONEYDO_WAGGLE_MODEL_KEY_TTL_SECONDS) ?? 7200 };
}

function compactJsonObject(value: Record<string, unknown>): JsonObject {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as JsonObject;
}

function parseOptionalInteger(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}
