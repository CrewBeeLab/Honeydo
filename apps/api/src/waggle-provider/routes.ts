import { createHash } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type {
  CallbackDeliverOutput,
  CallbackDeliverPayload,
  ConfirmationDescribeOutput,
  ConfirmationDescribePayload,
  ContextFetchOutput,
  ContextFetchPayload,
  JsonObject,
  ProviderCapabilityResolvePayload,
  ProviderCapabilityResolveOutput,
  ProviderRequestEnvelope,
  ProviderResponseEnvelope,
  ToolInvokeOutput,
  ToolInvokePayload,
} from "@crewbeelab/waggle-sdk/contracts";
import type { HoneydoProductStore } from "../product-store/product-store";
import { searchTodosForAgent, getAgentReadableTaxonomy } from "../internal-agent-tools/honeydo-agent-tools";
import {
  HONEYDO_WAGGLE_PROVIDER_ID,
  HONEYDO_WAGGLE_PROVIDER_PROTOCOL_VERSION,
  HONEYDO_WAGGLE_PROVIDER_VERSION,
  getHoneydoProviderRequirement,
  getHoneydoProviderSurface,
  isHoneydoAgentPackageId,
  isHoneydoCapabilityDeclared,
  isHoneydoOptionalCapabilityDeclared,
} from "../agent-harness/honeydo-waggle-surface";
import { nowIso } from "../shared/time";

type ProviderRequestHandler<TPayload, TOutput> = (envelope: ProviderRequestEnvelope<TPayload>, request: FastifyRequest) => Promise<TOutput> | TOutput;

const toolOperationByCapability: Record<string, string> = {
  "honeydo.todos.search": "todos.search",
  "honeydo.todo.search": "todos.search",
  "honeydo.todos.get": "todos.get",
  "honeydo.settings.get_taxonomy": "settings.get_taxonomy",
  "honeydo.todos.build_candidate": "todos.build_candidate",
  "honeydo.todo.build_candidate": "todos.build_candidate",
  "honeydo.dedupe.check": "dedupe.check",
  "honeydo.todo.dedupe_check": "dedupe.check",
  "honeydo.action_plans.create": "action_plans.create",
  "honeydo.todo.propose_delta": "action_plans.create",
  "honeydo.docs.draft_from_chat": "docs.draft_from_chat",
  "honeydo.doc.propose_save": "docs.draft_from_chat",
  "honeydo.docs.draft_decision_note": "docs.draft_decision_note",
  "honeydo.decision.analyze": "docs.draft_decision_note",
  "honeydo.docs.propose_link_todos": "docs.propose_link_todos",
  "honeydo.context.link_refs": "docs.propose_link_todos",
};

export function registerWaggleProviderRoutes(app: FastifyInstance, productStore: HoneydoProductStore): void {
  app.addHook("preHandler", async (request, reply) => {
    if (request.method === "GET" && isProviderHealthUrl(request.url)) return;
    if (!authorizeProviderRequest(request, reply)) return reply;
  });

  app.get("/health", async () => ({
    status: "ok",
    providerId: HONEYDO_WAGGLE_PROVIDER_ID,
    version: HONEYDO_WAGGLE_PROVIDER_VERSION,
    protocolVersion: HONEYDO_WAGGLE_PROVIDER_PROTOCOL_VERSION,
    capabilitiesHash: hashJson(buildCapabilityHashPayload()),
    time: nowIso(),
  }));

  app.post("/capabilities/resolve", async (request, reply) => respond(reply, request.body, async (envelope: ProviderRequestEnvelope<ProviderCapabilityResolvePayload>) => {
    const payload = envelope.payload;
    validateCapabilityResolvePayload(payload);
    const packageId = payload.run.agentPackageId;
    if (!isHoneydoAgentPackageId(packageId)) throw providerError("UNSUPPORTED_AGENT_PACKAGE", `Unsupported Honeydo AgentPackage: ${packageId}`);
    validatePackageRequirements(payload.packageRequirements, getHoneydoProviderRequirement(packageId));
    const surface = getHoneydoProviderSurface(packageId);
    if (!surface) throw providerError("SURFACE_NOT_FOUND", `No Honeydo provider surface found for ${packageId}`);

    const undeclared = findUndeclaredRunRequests(packageId, payload.run);
    if (undeclared.length > 0) throw providerError("UNDECLARED_CAPABILITY_REQUEST", `RunProviderRequest contains undeclared capabilities: ${undeclared.join(", ")}`);

    return {
      enabledTools: [...surface.requiredTools, ...intersection(payload.run.requestedTools, surface.optionalTools)],
      enabledContexts: [...surface.requiredContexts, ...intersection(payload.run.requestedContexts, surface.optionalContexts)],
      enabledCallbacks: [...surface.requiredCallbacks, ...intersection(payload.run.requestedCallbacks, surface.optionalCallbacks)],
      enabledConfirmationBridges: [...surface.requiredConfirmationBridges, ...intersection(payload.run.requestedConfirmationBridge ? [payload.run.requestedConfirmationBridge] : undefined, surface.optionalConfirmationBridges)],
      policyHints: {
        businessEffects: { mode: "proposal_only", confirmationOwner: "product" },
        confirmationRequired: ["honeydo.action_plans.create", "honeydo.todo.propose_delta", "honeydo.doc.propose_save"],
      },
      productVisibility: {
        exposeToolNameToUser: false,
        userVisibleCapabilitySummary: surface.userVisibleCapabilitySummary,
      },
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    } satisfies ProviderCapabilityResolveOutput;
  }));

  app.post("/tools/invoke", async (request, reply) => respond(reply, request.body, async (envelope: ProviderRequestEnvelope<ToolInvokePayload>) => {
    const packageId = envelope.runRef?.agentPackageId;
    if (!packageId || !isHoneydoCapabilityDeclared(packageId, normalizeToolName(envelope.payload.toolName), "tool")) {
      throw providerError("TOOL_NOT_IN_RUN_SURFACE", `Tool is not declared for this Honeydo AgentPackage: ${envelope.payload.toolName}`);
    }
    const operation = toolOperationByCapability[envelope.payload.toolName] ?? toolOperationByCapability[normalizeToolName(envelope.payload.toolName)];
    if (!operation) throw providerError("UNKNOWN_TOOL", `Unsupported Honeydo tool: ${envelope.payload.toolName}`);

    const response = await app.inject({
      method: "POST",
      url: `/internal/agent-tools/v1/${operation}`,
      headers: buildInternalToolHeaders(envelope, envelope.payload.toolCallId),
      payload: toInjectPayload(envelope.payload.input),
    });

    if (response.statusCode >= 400) throw providerError("TOOL_INVOKE_FAILED", `Internal tool failed: ${response.statusCode} ${response.body}`);
    return {
      toolCallId: envelope.payload.toolCallId,
      result: response.json<unknown>(),
      resultSchemaHash: hashJson(response.body),
      auditRef: `${envelope.runRef?.runId ?? "run"}:${envelope.payload.toolCallId}`,
    } satisfies ToolInvokeOutput;
  }));

  app.post("/contexts/fetch", async (request, reply) => respond(reply, request.body, (envelope: ProviderRequestEnvelope<ContextFetchPayload>) => {
    const packageId = envelope.runRef?.agentPackageId;
    if (!packageId || !isHoneydoCapabilityDeclared(packageId, envelope.payload.contextKey, "context")) {
      throw providerError("CONTEXT_NOT_IN_RUN_SURFACE", `Context is not declared for this Honeydo AgentPackage: ${envelope.payload.contextKey}`);
    }
    const value = fetchContext(productStore, envelope.payload, getWorkspaceIdFromPayload(envelope.payload.input));
    return {
      contextKey: envelope.payload.contextKey,
      value,
      snapshotVersion: hashJson(value),
      evidence: { policy: "store_ref_hash", hash: hashJson(value), summary: summarizeContext(envelope.payload.contextKey, value) },
    } satisfies ContextFetchOutput;
  }));

  app.post("/callbacks/deliver", async (request, reply) => respond(reply, request.body, async (envelope: ProviderRequestEnvelope<CallbackDeliverPayload>) => {
    const eventResponse = await app.inject({
      method: "POST",
      url: `/internal/waggle-callbacks/v1/runs/${encodeURIComponent(envelope.payload.runId)}/events`,
      headers: buildInternalCallbackHeaders(),
      payload: {
        eventId: envelope.payload.eventId,
        eventType: envelope.payload.eventType,
        sequence: envelope.payload.sequence,
        payload: envelope.payload.payload,
        idempotencyKey: envelope.payload.idempotencyKey,
      },
    });
    if (eventResponse.statusCode >= 400) throw providerError("CALLBACK_DELIVERY_FAILED", `Callback delivery failed: ${eventResponse.statusCode} ${eventResponse.body}`);
    return { accepted: true, productEventRef: envelope.payload.eventId } satisfies CallbackDeliverOutput;
  }));

  app.post("/confirmations/describe", async (request, reply) => respond(reply, request.body, (envelope: ProviderRequestEnvelope<ConfirmationDescribePayload>) => {
    return describeConfirmation(envelope.payload) satisfies ConfirmationDescribeOutput;
  }));
}

function validateCapabilityResolvePayload(payload: ProviderCapabilityResolvePayload): void {
  if (!payload.project?.projectId || !payload.packageRequirements || !payload.boundaryDraft) {
    throw providerError("INVALID_CAPABILITY_RESOLVE_PAYLOAD", "capabilities.resolve requires project, packageRequirements, and boundaryDraft per Waggle Provider Protocol v0.2");
  }
  if (payload.packageRequirements.agentPackageId !== payload.run.agentPackageId) {
    throw providerError("PACKAGE_REQUIREMENT_MISMATCH", "packageRequirements.agentPackageId must match run.agentPackageId");
  }
  if (!payload.boundaryDraft.productMode || payload.boundaryDraft.confirmationOwner !== "product") {
    throw providerError("UNSUPPORTED_BOUNDARY_MODE", "Honeydo provider only supports Product-integrated Mode with product-owned confirmation");
  }
}

function validatePackageRequirements(actual: ProviderCapabilityResolvePayload["packageRequirements"], expected: ReturnType<typeof getHoneydoProviderRequirement>): void {
  const fields: Array<keyof Pick<ProviderCapabilityResolvePayload["packageRequirements"], "requiredTools" | "optionalTools" | "requiredContexts" | "optionalContexts" | "requiredCallbacks" | "optionalCallbacks" | "requiredConfirmationBridges" | "optionalConfirmationBridges">> = ["requiredTools", "optionalTools", "requiredContexts", "optionalContexts", "requiredCallbacks", "optionalCallbacks", "requiredConfirmationBridges", "optionalConfirmationBridges"];
  const mismatched = fields.filter((field) => !sameStringList(actual[field], expected[field]));
  if (mismatched.length > 0 || actual.businessEffects?.mode !== expected.businessEffects?.mode || actual.businessEffects?.confirmationOwner !== expected.businessEffects?.confirmationOwner) {
    throw providerError("PACKAGE_REQUIREMENT_MISMATCH", `packageRequirements must match Honeydo AgentPackage declaration: ${mismatched.join(", ") || "businessEffects"}`);
  }
}

function sameStringList(left: readonly string[] | undefined, right: readonly string[] | undefined): boolean {
  return JSON.stringify([...(left ?? [])]) === JSON.stringify([...(right ?? [])]);
}

function authorizeProviderRequest(request: FastifyRequest, reply: FastifyReply): boolean {
  const expectedToken = process.env.HONEYDO_WAGGLE_PROVIDER_TOKEN;
  if (!expectedToken) {
    if (process.env.NODE_ENV === "production") {
      reply.status(503).send({ code: "WAGGLE_PROVIDER_TOKEN_REQUIRED", message: "HONEYDO_WAGGLE_PROVIDER_TOKEN must be configured in production" });
      return false;
    }
    return true;
  }
  const authorizationHeader = request.headers.authorization;
  const authorization = Array.isArray(authorizationHeader) ? authorizationHeader[0] : authorizationHeader ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : "";
  if (token !== expectedToken) {
    reply.status(401).send({ code: "UNAUTHORIZED", message: "Invalid Waggle Provider token" });
    return false;
  }
  return true;
}

function isProviderHealthUrl(url: string): boolean {
  const path = url.split("?", 1)[0] ?? url;
  return path === "/health" || path.endsWith("/health");
}

async function respond<TPayload, TOutput>(reply: FastifyReply, body: unknown, handler: ProviderRequestHandler<TPayload, TOutput>): Promise<void> {
  const envelope = parseEnvelope<TPayload>(body);
  try {
    const output = await handler(envelope, reply.request);
    const response: ProviderResponseEnvelope<TOutput> = { requestId: envelope.requestId, status: "ok", output, producedAt: nowIso(), signature: { mode: "none" } };
    reply.send(response);
  } catch (error) {
    const provider = normalizeProviderError(error);
    const response: ProviderResponseEnvelope = { requestId: envelope.requestId, status: provider.status, error: { code: provider.code, message: provider.message }, producedAt: nowIso(), signature: { mode: "none" } };
    reply.status(provider.httpStatus).send(response);
  }
}

function parseEnvelope<TPayload>(body: unknown): ProviderRequestEnvelope<TPayload> {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw providerError("INVALID_ENVELOPE", "Provider request envelope must be an object");
  const candidate = body as Partial<ProviderRequestEnvelope<TPayload>>;
  if (candidate.providerId !== HONEYDO_WAGGLE_PROVIDER_ID) throw providerError("INVALID_PROVIDER", "Provider request is not addressed to Honeydo");
  if (typeof candidate.requestId !== "string" || typeof candidate.providerInstallationId !== "string" || typeof candidate.sentAt !== "string" || typeof candidate.protocolVersion !== "string" || candidate.payload === undefined) {
    throw providerError("INVALID_ENVELOPE", "Provider request envelope is missing required fields");
  }
  return candidate as ProviderRequestEnvelope<TPayload>;
}

function buildInternalToolHeaders(envelope: ProviderRequestEnvelope<ToolInvokePayload>, toolCallId: string): Record<string, string> {
  const headers: Record<string, string> = {
    "x-waggle-agent-package-id": envelope.runRef?.agentPackageId ?? "honeydo.todo-manager",
    "x-waggle-run-id": envelope.runRef?.runId ?? "waggle-provider-run",
    "x-waggle-session-id": envelope.runRef?.sessionId ?? "waggle-provider-session",
    "x-waggle-tool-call-id": toolCallId,
    "x-waggle-idempotency-key": envelope.idempotencyKey ?? `${envelope.requestId}:${toolCallId}`,
    "x-waggle-workspace-id": getWorkspaceIdFromPayload(envelope.payload.input),
    "x-waggle-actor-user-id": envelope.runRef?.actorRef?.replace(/^user:/, "") ?? "waggle-provider-user",
    "x-waggle-run-permission-boundary-id": envelope.runRef?.runPermissionBoundaryId ?? `${envelope.runRef?.runId ?? envelope.requestId}:rpb`,
  };
  if (process.env.HONEYDO_AGENT_TOOL_TOKEN) headers.authorization = `Bearer ${process.env.HONEYDO_AGENT_TOOL_TOKEN}`;
  return headers;
}

function fetchContext(productStore: HoneydoProductStore, payload: ContextFetchPayload, workspaceId: string): unknown {
  if (payload.contextKey === "honeydo.current_todos_snapshot") return searchTodosForAgent(productStore, { limit: payload.maxItems ?? 50, workspaceId });
  if (payload.contextKey === "honeydo.workspace_settings") return getAgentReadableTaxonomy(productStore, workspaceId);
  if (payload.contextKey === "honeydo.recent_docs_refs") return { items: Array.from(productStore.docs.values()).filter((doc) => doc.workspaceId === workspaceId && !doc.deletedAt).slice(0, payload.maxItems ?? 20).map((doc) => ({ id: doc.id, title: doc.title, updatedAt: doc.updatedAt })) };
  if (payload.contextKey === "honeydo.decision_notes_refs") return { items: Array.from(productStore.docs.values()).filter((doc) => doc.workspaceId === workspaceId && !doc.deletedAt && /decision|决策/i.test(doc.title)).slice(0, payload.maxItems ?? 20).map((doc) => ({ id: doc.id, title: doc.title, updatedAt: doc.updatedAt })) };
  return { items: [], degraded: true, reason: `No Honeydo context fetcher implemented for ${payload.contextKey}` };
}

function buildInternalCallbackHeaders(): Record<string, string> {
  const token = process.env.HONEYDO_WAGGLE_CALLBACK_TOKEN ?? process.env.WAGGLE_CALLBACK_TOKEN;
  return token ? { authorization: `Bearer ${token}` } : {};
}

function describeConfirmation(payload: ConfirmationDescribePayload): ConfirmationDescribeOutput {
  const proposal = payload.proposal && typeof payload.proposal === "object" ? payload.proposal as Record<string, unknown> : {};
  const title = typeof proposal.title === "string" ? proposal.title : "确认 Honeydo Agent 建议";
  const summary = typeof proposal.summary === "string" ? proposal.summary : "Agent 生成了需要你确认的业务效果建议。确认前不会写入 Honeydo 业务库。";
  return {
    cardKind: payload.requestedBridge === "honeydo.doc_save_review_card" ? "DocSaveReviewCard" : "TodoDeltaReviewCard",
    title,
    summary,
    userVisibleEffects: extractUserVisibleEffects(proposal),
    supportedDecisions: ["approve", "reject", "revise_via_chat", "expire"],
  };
}

function extractUserVisibleEffects(proposal: Record<string, unknown>): readonly JsonObject[] {
  const effects = Array.isArray(proposal.effects) ? proposal.effects : Array.isArray(proposal.actions) ? proposal.actions : [];
  return effects.filter((effect): effect is JsonObject => Boolean(effect) && typeof effect === "object" && !Array.isArray(effect)).map((effect) => ({ ...effect, exposeToolNameToUser: false }));
}

function findUndeclaredRunRequests(packageId: string, run: ProviderCapabilityResolvePayload["run"]): string[] {
  const checks: Array<[readonly string[] | undefined, "tool" | "context" | "callback" | "confirmation"]> = [
    [run.requestedTools, "tool"],
    [run.requestedContexts, "context"],
    [run.requestedCallbacks, "callback"],
    [run.requestedConfirmationBridge ? [run.requestedConfirmationBridge] : undefined, "confirmation"],
  ];
  return checks.flatMap(([values, kind]) => (values ?? []).filter((value) => !isHoneydoOptionalCapabilityDeclared(packageId, value, kind)));
}

function intersection(left: readonly string[] | undefined, right: readonly string[]): string[] {
  return (left ?? []).filter((value) => right.includes(value));
}

function normalizeToolName(toolName: string): string {
  if (toolName === "honeydo.todo.search") return "honeydo.todos.search";
  if (toolName === "honeydo.todo.dedupe_check") return "honeydo.dedupe.check";
  if (toolName === "honeydo.todo.propose_delta") return "honeydo.action_plans.create";
  if (toolName === "honeydo.doc.propose_save") return "honeydo.docs.draft_from_chat";
  if (toolName === "honeydo.decision.analyze") return "honeydo.docs.draft_decision_note";
  if (toolName === "honeydo.context.link_refs") return "honeydo.docs.propose_link_todos";
  return toolName;
}

function getWorkspaceIdFromPayload(input: unknown): string {
  if (input && typeof input === "object" && !Array.isArray(input)) {
    const value = (input as Record<string, unknown>).workspaceId;
    if (typeof value === "string" && value.trim()) return value;
  }
  return process.env.HONEYDO_DEFAULT_WORKSPACE_ID ?? "default";
}

function toInjectPayload(input: unknown): Record<string, unknown> | string {
  if (input && typeof input === "object" && !Array.isArray(input)) return input as Record<string, unknown>;
  if (typeof input === "string") return input;
  return {};
}

function summarizeContext(contextKey: string, value: unknown): string {
  if (value && typeof value === "object" && "items" in value && Array.isArray((value as { items?: unknown }).items)) return `${contextKey}: ${(value as { items: unknown[] }).items.length} items`;
  return contextKey;
}

function buildCapabilityHashPayload(): JsonObject {
  return {
    providerId: HONEYDO_WAGGLE_PROVIDER_ID,
    version: HONEYDO_WAGGLE_PROVIDER_VERSION,
    packages: {
      "honeydo.todo-manager": getHoneydoProviderRequirement("honeydo.todo-manager") as unknown as JsonObject,
      "honeydo.decision-council": getHoneydoProviderRequirement("honeydo.decision-council") as unknown as JsonObject,
      "honeydo.docs-assistant": getHoneydoProviderRequirement("honeydo.docs-assistant") as unknown as JsonObject,
      "honeydo.chat-assistant": getHoneydoProviderRequirement("honeydo.chat-assistant") as unknown as JsonObject,
    },
  };
}

function hashJson(value: unknown): string {
  return `sha256:${createHash("sha256").update(typeof value === "string" ? value : JSON.stringify(value)).digest("hex")}`;
}

function providerError(code: string, message: string, httpStatus = 400, status: ProviderResponseEnvelope["status"] = "error"): ProviderRouteError {
  return new ProviderRouteError(code, message, httpStatus, status);
}

class ProviderRouteError extends Error {
  constructor(readonly code: string, message: string, readonly httpStatus: number, readonly status: ProviderResponseEnvelope["status"]) {
    super(message);
  }
}

function normalizeProviderError(error: unknown): ProviderRouteError {
  if (error instanceof ProviderRouteError) return error;
  return providerError("PROVIDER_ERROR", error instanceof Error ? error.message : String(error), 500);
}
