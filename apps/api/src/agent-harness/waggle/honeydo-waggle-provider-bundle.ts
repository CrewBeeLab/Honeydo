import type { CallbackEventDefinition, ConfirmationBridgeDefinition, ContextDefinition, JsonObject, ProviderBundle, ToolDefinition } from "@crewbeelab/waggle-sdk/contracts";
import { HONEYDO_DOC_SAVE_REVIEW_BRIDGE, HONEYDO_TODO_REVIEW_BRIDGE, HONEYDO_WAGGLE_PROVIDER_ID, HONEYDO_WAGGLE_PROVIDER_VERSION } from "../honeydo-waggle-surface";

const emptyObjectSchema = { type: "object", additionalProperties: true } as const satisfies JsonObject;

export const HONEYDO_PROVIDER_TOOL_NAMES = [
  "honeydo.todos.search",
  "honeydo.todos.get",
  "honeydo.settings.get_taxonomy",
  "honeydo.todos.build_candidate",
  "honeydo.dedupe.check",
  "honeydo.action_plans.create",
  "honeydo.docs.draft_from_chat",
  "honeydo.docs.draft_decision_note",
  "honeydo.docs.propose_link_todos",
] as const;

export const HONEYDO_PROVIDER_CONTEXT_KEYS = [
  "honeydo.current_todos_snapshot",
  "honeydo.workspace_settings",
  "honeydo.recent_docs_refs",
  "honeydo.decision_notes_refs",
] as const;

export const HONEYDO_PROVIDER_CALLBACK_EVENTS = [
  "business_effect.proposed",
  "confirmation.requested",
  "message.completed",
  "artifact.created",
  "evidence.ready",
] as const;

export const HONEYDO_PROVIDER_CAPABILITIES = [
  ...HONEYDO_PROVIDER_TOOL_NAMES,
  ...HONEYDO_PROVIDER_CONTEXT_KEYS,
  ...HONEYDO_PROVIDER_CALLBACK_EVENTS,
  HONEYDO_TODO_REVIEW_BRIDGE,
  HONEYDO_DOC_SAVE_REVIEW_BRIDGE,
] as const;

export type HoneydoConfirmationBridgeDefinition = Omit<ConfirmationBridgeDefinition, "callbackEventTypes"> & {
  callbackEventTypes: readonly ("business_effect.proposed" | "confirmation.requested")[];
};

export type HoneydoProviderBundle = Omit<ProviderBundle, "capabilities"> & {
  capabilities: Omit<ProviderBundle["capabilities"], "confirmations"> & {
    confirmations: readonly HoneydoConfirmationBridgeDefinition[];
  };
};

export const HONEYDO_PROVIDER_BUNDLE: HoneydoProviderBundle = {
  schemaVersion: "waggle.provider-bundle.v0.2",
  providerId: HONEYDO_WAGGLE_PROVIDER_ID,
  version: HONEYDO_WAGGLE_PROVIDER_VERSION,
  displayName: "Honeydo",
  metadata: {
    productFamily: "honeydo",
    description: "Product-owned Agent capability surface for Honeydo Todo, Council and Docs flows.",
    owner: "honeydo-backend",
  },
  transport: {
    protocol: "http",
    baseUrl: process.env.HONEYDO_WAGGLE_PROVIDER_BASE_URL,
    healthPath: "/health",
    capabilitiesResolvePath: "/capabilities/resolve",
    toolsInvokePath: "/tools/invoke",
    contextsFetchPath: "/contexts/fetch",
    callbacksDeliverPath: "/callbacks/deliver",
    confirmationsDescribePath: "/confirmations/describe",
    auth: { mode: "service_token", credentialScope: "provider_transport_only" },
  },
  capabilities: {
    tools: [
      tool("honeydo.todos.search", "Search Todos", "Search existing Todo items in the current workspace.", "read", "low", false, "todos:read"),
      tool("honeydo.todos.get", "Get Todo", "Read one existing Todo item by id.", "read", "low", false, "todos:read"),
      tool("honeydo.settings.get_taxonomy", "Get Taxonomy", "Read priority/type taxonomy and Agent behavior settings.", "read", "low", false, "settings:read"),
      tool("honeydo.todos.build_candidate", "Build Todo Candidate", "Convert user text into editable Todo candidates.", "propose", "low", false, "todos:candidate"),
      tool("honeydo.dedupe.check", "Check Duplicates", "Check Todo candidate similarity before write proposals.", "read", "low", false, "dedupe:read"),
      tool("honeydo.action_plans.create", "Create ActionPlan", "Create a pending business-effect ActionPlan for product confirmation.", "propose", "medium", true, "action_plans:create", "BusinessEffectProposal"),
      tool("honeydo.docs.draft_from_chat", "Draft Markdown From Chat", "Draft non-persisted Markdown from chat context.", "draft", "low", false, "docs:draft", "ArtifactRef"),
      tool("honeydo.docs.draft_decision_note", "Draft Decision Note", "Draft a non-persisted Decision Note from Council context.", "draft", "low", false, "docs:draft", "ArtifactRef"),
      tool("honeydo.docs.propose_link_todos", "Propose Todo Links", "Suggest Todo references for a Markdown document.", "propose", "low", false, "docs:link_proposal"),
    ],
    contexts: [
      context("honeydo.current_todos_snapshot", "Current visible Todos for the actor.", "snapshot"),
      context("honeydo.workspace_settings", "Current workspace taxonomy and Agent settings.", "snapshot"),
      context("honeydo.recent_docs_refs", "Recent document references for context.", "refs"),
      context("honeydo.decision_notes_refs", "Recent decision-note references for Council context.", "refs"),
    ],
    callbacks: HONEYDO_PROVIDER_CALLBACK_EVENTS.map((eventType) => ({ eventType, schemaRef: "HoneydoCallbackEvent", delivery: "outbox_retry", description: `Honeydo callback event ${eventType}` }) satisfies CallbackEventDefinition),
    confirmations: [confirmationBridge(HONEYDO_TODO_REVIEW_BRIDGE, ["TodoDeltaReviewCard"], ["honeydo.todo_delta", "business_effect_proposal"]), confirmationBridge(HONEYDO_DOC_SAVE_REVIEW_BRIDGE, ["DocSaveReviewCard"], ["honeydo.doc_save", "business_effect_proposal"])],
  },
  compatibility: { waggleProtocol: ">=0.8 <0.10", providerSchema: "waggle.provider-bundle.v0.2" },
  riskDefaults: { read: "allow", propose: "allow", write: "product_confirmation_required", destructive: "deny", execute: "deny", external: "deny" },
};

function tool(name: string, title: string, description: string, effect: ToolDefinition["effect"], riskLevel: ToolDefinition["riskLevel"], confirmationRequired: boolean, requiredScope: string, outputContract?: ToolDefinition["outputContract"]): ToolDefinition {
  return {
    name,
    namespace: "honeydo",
    description: `${title}: ${description}`,
    inputSchema: emptyObjectSchema,
    outputSchema: emptyObjectSchema,
    providerRef: HONEYDO_WAGGLE_PROVIDER_ID,
    implementationType: "product_provider",
    requiredScope,
    riskLevel,
    confirmationRequired,
    defaultDecision: confirmationRequired ? "product_confirmation_required" : "allow",
    confirmationOwner: confirmationRequired ? "product" : "none",
    resourceScopes: [requiredScope],
    implementationEndpoint: "/waggle-provider/v1/tools/invoke",
    auditPolicy: "store_redacted",
    timeoutMs: 30_000,
    retryPolicy: { maxAttempts: 2 },
    effect,
    directBusinessWrite: false,
    idempotencyRequired: confirmationRequired,
    toolProxyRequired: true,
    productCredentialPolicy: "tool_proxy_injected",
    outputContract,
    agentCallable: true,
    productMode: { exposeToolNameToUser: false, proposalRequired: confirmationRequired, commitRequiresProductConfirmation: confirmationRequired },
  };
}

function context(key: string, description: string, type: ContextDefinition["type"]): ContextDefinition {
  return { key, providerRef: HONEYDO_WAGGLE_PROVIDER_ID, description, type, outputSchemaRef: "HoneydoContext", maxBytes: 20_000, maxItems: 50, freshness: "run_start", redactionPolicyRef: "honeydo.default", evidencePolicy: "store_ref_hash" };
}

function confirmationBridge(bridgeName: string, cardKinds: string[], supportedProposalTypes: string[]): HoneydoConfirmationBridgeDefinition {
  return { providerId: HONEYDO_WAGGLE_PROVIDER_ID, owner: "product", mode: "callback_then_decide", supportedProposalTypes, supportedDecisions: ["approve", "reject", "revise_via_chat", "expire"], callbackEventTypes: ["business_effect.proposed", "confirmation.requested"], productUiContract: { cardKinds, exposeToolNameToUser: false, requireBusinessSummary: true, allowStructuredRevision: true } };
}
