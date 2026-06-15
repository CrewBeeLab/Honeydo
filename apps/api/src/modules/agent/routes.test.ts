import assert from "node:assert/strict";
import { createInMemoryProductStore } from "../../product-store/in-memory-product-store";
import { extractTodoCandidatesFromMessageWithSemanticFallback, judgeDuplicateMatchesForCandidate } from "./todo-candidate-extraction";
import { createReadOnlyTodoQueryResponse, extractTodoCandidatesFromMessage, isReadOnlyTodoQuery } from "./routes";

const store = createInMemoryProductStore();

const candidates = extractTodoCandidatesFromMessage(store, "整理客户会议纪要\n完成 Honeydo v0.2 框架搭建");

assert.equal(candidates.length, 2);
assert.equal(candidates[0].title, "整理客户会议纪要");
assert.equal(candidates[0].status, "pending");
assert.equal(candidates[1].status, "duplicate");
assert.equal(candidates[1].duplicateMatches?.[0]?.existingTodoId, "todo_seed_1");

const vectorReferenceOnlyMatches = judgeDuplicateMatchesForCandidate("给客户发送报价单", [{ existingTodoId: "todo_seed_1", existingTitle: "整理客户会议纪要", similarity: 0.93, reason: "pgvector semantic reference", matchedFields: ["semantic_embedding"], suggestedAction: "ask_user" }]);
assert.equal(vectorReferenceOnlyMatches.length, 0, "vector-only similarity must not be treated as a duplicate without Agent judgement evidence");

const semanticReferenceStore = createInMemoryProductStore();
semanticReferenceStore.findSemanticTodoDuplicates = async () => [{ existingTodoId: "todo_seed_1", existingTitle: "整理客户会议纪要", similarity: 0.93, reason: "pgvector semantic reference", matchedFields: ["semantic_embedding"], suggestedAction: "ask_user" }];
const semanticReferenceCandidates = await extractTodoCandidatesFromMessageWithSemanticFallback(semanticReferenceStore, "default", "给客户发送报价单");
assert.equal(semanticReferenceCandidates[0]?.status, "pending", "Agent should allow creation when vector reference is judged not duplicate");

const datedCandidates = extractTodoCandidatesFromMessage(store, "明天整理客户会议纪要");
assert.match(datedCandidates[0].dueAt ?? "", /^\d{4}-\d{2}-\d{2}$/);

assert.equal(isReadOnlyTodoQuery("有哪些 P1 待办？"), true);
assert.equal(isReadOnlyTodoQuery("帮我加一个 P1 待办"), false);

const queryResponse = createReadOnlyTodoQueryResponse(store, "有哪些 P1 待办？");
assert.ok(queryResponse);
assert.equal(queryResponse.todos.length, 1);
assert.equal(queryResponse.todos[0].id, "todo_seed_1");
assert.match(queryResponse.reply, /未生成 ActionPlan/);

process.env.NODE_ENV = "test";
const { buildApp } = await import("../../main");
const routeStore = createInMemoryProductStore();
routeStore.todos.set("todo_route_honeydo_publish", { ...routeStore.todos.get("todo_seed_1")!, id: "todo_route_honeydo_publish", title: "准备 Honeydo 发布检查", priority: "P2", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
routeStore.todos.set("todo_other_workspace_secret", { ...routeStore.todos.get("todo_seed_1")!, id: "todo_other_workspace_secret", workspaceId: "other_workspace", title: "Honeydo other workspace secret", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
routeStore.agentRuns.set("agent_run_tool_test", { id: "agent_run_tool_test", workspaceId: "default", sessionId: "session_route_test", agentId: "honeydo.todo-manager", mode: "agent-package", status: "running", actorUserId: "dev-user", input: { message: "tool test", packageRef: { id: "honeydo.todo-manager", version: "0.3.0" } }, createdAt: new Date().toISOString(), startedAt: new Date().toISOString() });
const app = buildApp(routeStore);
await app.ready();

const toolHeaders = { "x-waggle-agent-package-id": "honeydo.todo-manager", "x-waggle-run-id": "agent_run_tool_test", "x-waggle-tool-call-id": "tool_call_test_1", "x-waggle-idempotency-key": "idem_tool_test_1", "x-waggle-workspace-id": "default", "x-waggle-run-permission-boundary-id": "rpb_tool_test_1" };
const toolResponse = await app.inject({ method: "POST", url: "/internal/agent-tools/v1/todos.search", headers: toolHeaders, payload: { query: "Honeydo" } });
assert.equal(toolResponse.statusCode, 200);
assert.equal(toolResponse.json<{ items: Array<{ id: string }> }>().items.some((item) => item.id === "todo_other_workspace_secret"), false, "internal Agent tool search must not leak Todos from another workspace");
assert.equal(routeStore.idempotencyKeys.get("idem_tool_test_1")?.status, "completed", "successful internal tool call should complete idempotency key");
assert.equal(routeStore.agentToolCalls.get("tool_call_test_1")?.status, "completed", "internal tool call should be recorded against AgentRun");
assert.ok(Array.from(routeStore.auditLogs.values()).some((event) => event.eventType === "agent_tool.call.started" && event.targetId === "todos.search"), "internal tool start should be audited");
assert.ok(Array.from(routeStore.auditLogs.values()).some((event) => event.eventType === "agent_tool.call.completed" && event.targetId === "todos.search"), "internal tool completion should be audited");
const duplicateToolResponse = await app.inject({ method: "POST", url: "/internal/agent-tools/v1/todos.search", headers: toolHeaders, payload: { query: "Honeydo" } });
assert.equal(duplicateToolResponse.statusCode, 409, "duplicate internal tool idempotency key should be rejected");

const contextResponse = await app.inject({ method: "POST", url: "/api/v1/agent/context", payload: { productSessionId: "session_route_test", currentRoute: "/todos", visibleState: { filter: "today" } } });
assert.equal(contextResponse.statusCode, 200);
assert.equal(contextResponse.json<{ productId: string; data_boundary?: { businessDatabaseOwner?: string } }>().productId, "honeydo", "Agent context provider should expose the Honeydo product context id");
assert.equal(contextResponse.json<{ data_boundary?: { businessDatabaseOwner?: string } }>().data_boundary?.businessDatabaseOwner, "product_backend", "Agent context provider must preserve product-owned business boundary");

const candidateResponse = await app.inject({
  method: "POST",
  url: "/api/v1/agent/sessions/session_route_test/messages",
  payload: { message: "明天整理客户会议纪要\n完成 Honeydo v0.2 框架搭建" },
});
assert.equal(candidateResponse.statusCode, 200);
const understandingBody = candidateResponse.json() as { actionPlanId?: string; agentRunId?: string; cards?: Array<{ type: string; payload: unknown }> };
assert.equal(understandingBody.actionPlanId, undefined, "Agent write flow should ask for understanding confirmation before creating an ActionPlan");
assert.ok(understandingBody.agentRunId, "Agent message POST should create an AgentRun even in scaffold mode");
assert.equal(routeStore.agentRuns.get(understandingBody.agentRunId!)?.status, "completed", "synchronous scaffold AgentRun should complete after responding");
assert.equal(routeStore.agentRuns.get(understandingBody.agentRunId!)?.agentId, "honeydo.todo-manager", "AgentRun should be routed by AgentPackage id");
assert.equal(routeStore.agentRuns.get(understandingBody.agentRunId!)?.mode, "agent-package", "AgentRun mode should identify package-based execution");
assert.equal(routeStore.agentRuns.get(understandingBody.agentRunId!)?.context?.implementation, "agent-harness-adapter", "Agent message route should create runs through the Agent Harness adapter");
assert.ok(Array.from(routeStore.agentRunEvents.values()).some((event) => event.agentRunId === understandingBody.agentRunId && event.eventType === "run.created"), "Agent Harness should persist run.created event");
assert.ok(Array.from(routeStore.agentRunEvents.values()).some((event) => event.agentRunId === understandingBody.agentRunId && event.eventType === "run.succeeded"), "Agent Harness should persist terminal run event");
assert.ok(Array.from(routeStore.chatMessages.values()).some((message) => message.agentRunId === understandingBody.agentRunId && message.messageType === "understanding"), "Agent response chat payload should retain agentRunId for replay/audit");
assert.ok(understandingBody.cards?.some((card) => card.type === "understanding_prompt"));
const understandingReplayResponse = await app.inject({ method: "GET", url: "/api/v1/agent/sessions/session_route_test" });
assert.equal(understandingReplayResponse.statusCode, 200);
assert.match(understandingReplayResponse.json<{ understandingPrompt?: { sourceRawText?: string } }>().understandingPrompt?.sourceRawText ?? "", /明天整理客户会议纪要/);

const confirmedCandidateResponse = await app.inject({
  method: "POST",
  url: "/api/v1/agent/sessions/session_route_test/messages",
  payload: { message: "明天整理客户会议纪要\n完成 Honeydo v0.2 框架搭建", confirmedUnderstanding: true },
});
assert.equal(confirmedCandidateResponse.statusCode, 200);
const candidateBody = confirmedCandidateResponse.json() as { actionPlanId?: string; agentRunId?: string; cards?: Array<{ type: string; payload: unknown }> };
assert.ok(candidateBody.actionPlanId);
assert.ok(candidateBody.agentRunId);
assert.equal(routeStore.actionPlans.get(candidateBody.actionPlanId!)?.agentRunId, candidateBody.agentRunId, "created ActionPlan should be linked to the AgentRun that proposed it");
assert.ok(Array.from(routeStore.agentToolCalls.values()).some((call) => call.agentRunId === candidateBody.agentRunId && call.toolName === "action_plans.create" && call.status === "completed"), "Agent ActionPlan proposal should pass through the internal Tool Provider boundary");
assert.ok(Array.from(routeStore.auditLogs.values()).some((event) => event.eventType === "agent_tool.call.completed" && event.targetId === "action_plans.create"), "ActionPlan proposal tool call should be audited");
const candidatePayload = candidateBody.cards?.find((card) => card.type === "candidate_todo")?.payload as { candidates?: Array<{ dueAt?: string; status?: string }> } | undefined;
assert.match(candidatePayload?.candidates?.[0]?.dueAt ?? "", /^\d{4}-\d{2}-\d{2}$/);
assert.equal(candidatePayload?.candidates?.[1]?.status, "duplicate");
const duplicatePayload = candidateBody.cards?.find((card) => card.type === "duplicate_check")?.payload as { matches?: Array<{ candidateTitle?: string; existingTodoId?: string; similarity?: number; reason?: string }> } | undefined;
const duplicate = duplicatePayload?.matches?.[0];
assert.ok(duplicate);

process.env.HONEYDO_WAGGLE_CALLBACK_TOKEN = "callback-test-token";
const unauthorizedCallbackResponse = await app.inject({
  method: "POST",
  url: `/internal/waggle-callbacks/v1/runs/${candidateBody.agentRunId}/events`,
  payload: { type: "run.completed", payload: { status: "completed" } },
});
assert.equal(unauthorizedCallbackResponse.statusCode, 401, "Waggle callbacks must be service-token protected when callback token is configured");
const callbackResponse = await app.inject({
  method: "POST",
  url: `/internal/waggle-callbacks/v1/runs/${candidateBody.agentRunId}/events`,
  headers: { authorization: "Bearer callback-test-token" },
  payload: { type: "run.succeeded", payload: { status: "completed" } },
});
delete process.env.HONEYDO_WAGGLE_CALLBACK_TOKEN;
assert.equal(callbackResponse.statusCode, 202);
assert.ok(Array.from(routeStore.agentRunEvents.values()).some((event) => event.agentRunId === candidateBody.agentRunId && event.eventType === "run.succeeded"), "Waggle callback events should be persisted against AgentRun");
assert.equal(routeStore.agentRuns.get(candidateBody.agentRunId!)?.status, "completed", "run.succeeded callback should complete the AgentRun projection");

const confirmationCallbackResponse = await app.inject({
  method: "POST",
  url: `/internal/waggle-callbacks/v1/runs/${candidateBody.agentRunId}/events`,
  payload: { type: "confirmation.requested", payload: { id: "proposal_callback_test", proposalId: "proposal_callback_test", summary: "Confirm callback proposal" } },
});
assert.equal(confirmationCallbackResponse.statusCode, 202);
assert.ok(Array.from(routeStore.chatMessages.values()).some((message) => message.agentRunId === candidateBody.agentRunId && message.messageType === "confirmation"), "confirmation.requested should project to a product confirmation card");

const reviseDuplicateResponse = await app.inject({
  method: "POST",
  url: `/api/v1/agent/action-plans/${candidateBody.actionPlanId}/revise`,
  payload: {
    summary: "记录重复处理反馈。",
    actions: [],
    dedupeDecisions: [{ id: "decision_test_1", candidateTitle: duplicate.candidateTitle, existingTodoId: duplicate.existingTodoId, similarity: duplicate.similarity, reason: duplicate.reason, decision: "skip", actionPlanId: candidateBody.actionPlanId, decidedAt: new Date().toISOString() }],
    feedback: { messageType: "correction", content: "这条确认重复，不要新增。", payload: { correctionType: "duplicate_decision", userIntentText: "这条确认重复，不要新增。" } },
  },
});
assert.equal(reviseDuplicateResponse.statusCode, 200);
assert.ok(Array.from(routeStore.chatMessages.values()).some((message) => message.messageType === "correction" && message.payload?.actionPlanId === candidateBody.actionPlanId), "revision feedback should be persisted as correction chat payload");
assert.ok(Array.from(routeStore.chatMessages.values()).some((message) => message.messageType === "duplicate" && message.payload?.actionPlanId === candidateBody.actionPlanId), "dedupe decision feedback should be persisted as chat payload");

const pendingReplayResponse = await app.inject({ method: "GET", url: "/api/v1/agent/sessions/session_route_test" });
const pendingReplay = pendingReplayResponse.json() as { actionPlan?: { id?: string }; candidates?: unknown[]; duplicates?: unknown[] };
assert.equal(pendingReplay.actionPlan?.id, candidateBody.actionPlanId, "pending session replay should include latest ActionPlan");
assert.ok((pendingReplay.candidates?.length ?? 0) >= 2, "pending session replay should include candidate cards");

const projectedProposalResponse = await app.inject({
  method: "POST",
  url: `/internal/waggle-callbacks/v1/runs/${candidateBody.agentRunId}/events`,
  payload: {
    eventId: "event_projection_test_1",
    eventType: "business_effect.proposed",
    idempotencyKey: "idem_projection_test_1",
    payload: {
      proposalId: "proposal_projection_test_1",
      confirmationId: "confirmation_projection_test_1",
      projectId: "project_projection_test_1",
      runId: "waggle_run_projection_test_1",
      actorRef: "user:dev-user",
      workspaceId: "other_workspace",
      sessionId: "other_session",
      title: "创建回调 Todo",
      summary: "Waggle 回调提出一个 Todo 创建建议。",
      riskLevel: "low",
      actions: [{ type: "create_todo", previewText: "创建：回调 Todo", payload: { title: "回调 Todo", priority: "P3", type: "整理" } }],
    },
  },
});
assert.equal(projectedProposalResponse.statusCode, 202);
const projectedPlan = Array.from(routeStore.actionPlans.values()).find((plan) => plan.actions.some((action) => action.payload.proposalId === "proposal_projection_test_1"));
assert.ok(projectedPlan, "business_effect.proposed callback should project into a pending Honeydo ActionPlan");
assert.equal(projectedPlan?.status, "pending_confirmation");
assert.equal(projectedPlan?.workspaceId, "default", "callback projection must bind ActionPlan workspace to the matched AgentRun, not callback payload");
assert.equal(projectedPlan?.sessionId, "session_route_test", "callback projection must bind ActionPlan session to the matched AgentRun, not callback payload");
assert.ok(Array.from(routeStore.chatMessages.values()).some((message) => message.messageType === "confirmation" && message.payload?.actionPlanId === projectedPlan?.id), "projected proposal should append a user-visible confirmation chat card");
const duplicateProjectionResponse = await app.inject({
  method: "POST",
  url: `/internal/waggle-callbacks/v1/runs/${candidateBody.agentRunId}/events`,
  payload: { eventId: "event_projection_test_1", eventType: "business_effect.proposed", idempotencyKey: "idem_projection_test_1", payload: {} },
});
assert.equal(duplicateProjectionResponse.statusCode, 202);
assert.equal(duplicateProjectionResponse.json<{ duplicate?: boolean }>().duplicate, true, "callback projection should be idempotent by event id / idempotency key");

const originalFetch = globalThis.fetch;
const waggleCommitReports: Array<{ url: string; body: Record<string, unknown>; authorization?: string }> = [];
globalThis.fetch = async (input: string | URL | Request, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  const headers = init?.headers instanceof Headers ? Object.fromEntries(init.headers.entries()) : init?.headers && !Array.isArray(init.headers) ? init.headers as Record<string, string> : {};
  const body = typeof init?.body === "string" ? JSON.parse(init.body) as Record<string, unknown> : {};
  waggleCommitReports.push({ url, body, authorization: headers.Authorization ?? headers.authorization });
  return new Response(JSON.stringify({ accepted: true }), { status: 200, headers: { "Content-Type": "application/json" } });
};
process.env.WAGGLE_TOKEN = "waggle-report-token";
process.env.WAGGLE_URL = "http://waggle.test";
const projectedPlanConfirmResponse = await app.inject({ method: "POST", url: `/api/v1/agent/action-plans/${projectedPlan?.id}/confirm` }).finally(() => {
  delete process.env.WAGGLE_TOKEN;
  delete process.env.WAGGLE_URL;
  globalThis.fetch = originalFetch;
});
assert.equal(projectedPlanConfirmResponse.statusCode, 200);
assert.equal(waggleCommitReports.length, 1, "confirmed Waggle proposal should report ProductCommitResult back to Waggle evidence");
assert.match(waggleCommitReports[0].url, /confirmation_projection_test_1/);
assert.equal(waggleCommitReports[0].authorization, "Bearer waggle-report-token");
const commitMetadata = waggleCommitReports[0].body.metadata as { productCommit?: { proposalId?: string; confirmationId?: string; projectId?: string; runId?: string; status?: string; payloadHash?: string }; committedEffects?: unknown[] } | undefined;
assert.equal(commitMetadata?.productCommit?.proposalId, "proposal_projection_test_1");
assert.equal(commitMetadata?.productCommit?.confirmationId, "confirmation_projection_test_1");
assert.equal(commitMetadata?.productCommit?.projectId, "project_projection_test_1");
assert.equal(commitMetadata?.productCommit?.runId, "waggle_run_projection_test_1");
assert.equal(commitMetadata?.productCommit?.status, "committed");
assert.match(commitMetadata?.productCommit?.payloadHash ?? "", /^sha256:/);
assert.ok(Array.from(routeStore.agentRunEvents.values()).some((event) => event.agentRunId === candidateBody.agentRunId && event.eventType === "product_commit.reported"), "Honeydo should retain local product_commit.reported evidence event");

const evidenceReadyResponse = await app.inject({
  method: "POST",
  url: `/internal/waggle-callbacks/v1/runs/${candidateBody.agentRunId}/events`,
  payload: {
    eventId: "event_evidence_ready_test_1",
    eventType: "evidence.ready",
    idempotencyKey: "idem_evidence_ready_test_1",
    payload: {
      summary: "Evidence bundle ready for developer inspection.",
      apiKey: "must-not-persist",
      modelRequest: { credential: { apiKey: "must-not-persist-nested" } },
      credentialFingerprint: "fp_safe_to_store",
    },
  },
});
assert.equal(evidenceReadyResponse.statusCode, 202);
const evidenceEvent = Array.from(routeStore.agentRunEvents.values()).find((event) => event.eventType === "evidence.ready" && event.agentRunId === candidateBody.agentRunId);
const evidencePayload = (evidenceEvent?.payload as { payload?: { apiKey?: unknown; modelRequest?: unknown; credentialFingerprint?: unknown } } | undefined)?.payload;
assert.equal(evidencePayload?.apiKey, "[REDACTED]", "callback persistence must redact raw model/api keys");
assert.equal(evidencePayload?.modelRequest, "[REDACTED]", "callback persistence must redact modelRequest credentials");
assert.equal(evidencePayload?.credentialFingerprint, "fp_safe_to_store", "callback persistence should keep safe credential fingerprint evidence");
assert.ok(Array.from(routeStore.chatMessages.values()).some((message) => message.messageType === "text" && message.payload?.redacted === true && /Evidence bundle ready/.test(message.content)), "evidence.ready should project a redacted evidence-ready message");

const ambiguousUpdateResponse = await app.inject({
  method: "POST",
  url: "/api/v1/agent/sessions/session_route_test/messages",
  payload: { message: "把 Honeydo 改成 P2", confirmedUnderstanding: true },
});
assert.equal(ambiguousUpdateResponse.statusCode, 200);
const ambiguousBody = ambiguousUpdateResponse.json() as { actionPlanId?: string; cards?: Array<{ type: string; payload: { todos?: unknown[] } }> };
assert.equal(ambiguousBody.actionPlanId, undefined, "ambiguous Agent update should not create an ActionPlan before target selection");
assert.equal(ambiguousBody.cards?.find((card) => card.type === "target_selection")?.payload.todos?.length, 2, "ambiguous Agent update should expose target selection candidates");
const targetReplayResponse = await app.inject({ method: "GET", url: "/api/v1/agent/sessions/session_route_test" });
assert.equal(targetReplayResponse.json<{ targetSelection?: { todos?: unknown[] } }>().targetSelection?.todos?.length, 2, "target selection should replay from chat payload");

const updateResponse = await app.inject({
  method: "POST",
  url: "/api/v1/agent/sessions/session_route_test/messages",
  payload: { message: "把完成 Honeydo v0.2 框架搭建改成 P2", confirmedUnderstanding: true },
});

assert.equal(updateResponse.statusCode, 200);
const updateBody = updateResponse.json() as { actionPlanId?: string; cards?: Array<{ type: string; payload: unknown }> };
assert.ok(updateBody.actionPlanId, "Agent update intent should create an ActionPlan");
const updateActionPlan = updateBody.cards?.find((card) => card.type === "action_plan")?.payload as { actions?: Array<{ type?: string; targetId?: string }> } | undefined;
assert.equal(updateActionPlan?.actions?.[0]?.type, "update_todo");
assert.equal(updateActionPlan?.actions?.[0]?.targetId, "todo_seed_1");
assert.equal(routeStore.todos.get("todo_seed_1")?.priority, "P1", "pending Agent update must not write Todo");

const updateConfirmResponse = await app.inject({
  method: "POST",
  url: `/api/v1/agent/action-plans/${updateBody.actionPlanId}/confirm`,
});

assert.equal(updateConfirmResponse.statusCode, 200);
assert.equal(routeStore.todos.get("todo_seed_1")?.priority, "P2", "confirmed Agent update writes Todo");
const repeatConfirmResponse = await app.inject({
  method: "POST",
  url: `/api/v1/agent/action-plans/${updateBody.actionPlanId}/confirm`,
});
assert.equal(repeatConfirmResponse.statusCode, 200, "repeated confirm should be idempotent");

const completeResponse = await app.inject({
  method: "POST",
  url: "/api/v1/agent/sessions/session_route_test/messages",
  payload: { message: "把完成 Honeydo v0.2 框架搭建标记完成", confirmedUnderstanding: true },
});
const completeBody = completeResponse.json() as { actionPlanId?: string; cards?: Array<{ type: string; payload: unknown }> };
const completeActionPlan = completeBody.cards?.find((card) => card.type === "action_plan")?.payload as { actions?: Array<{ type?: string }> } | undefined;
assert.equal(completeActionPlan?.actions?.[0]?.type, "complete_todo");
assert.ok(completeBody.actionPlanId);
await app.inject({ method: "POST", url: `/api/v1/agent/action-plans/${completeBody.actionPlanId}/confirm` });
assert.equal(routeStore.todos.get("todo_seed_1")?.status, "done", "confirmed Agent complete marks Todo done");

const deleteResponse = await app.inject({
  method: "POST",
  url: "/api/v1/agent/sessions/session_route_test/messages",
  payload: { message: "删除完成 Honeydo v0.2 框架搭建", confirmedUnderstanding: true },
});
const deleteBody = deleteResponse.json() as { actionPlanId?: string; cards?: Array<{ type: string; payload: unknown }> };
const deleteActionPlan = deleteBody.cards?.find((card) => card.type === "action_plan")?.payload as { actions?: Array<{ type?: string }>; riskLevel?: string } | undefined;
assert.equal(deleteActionPlan?.actions?.[0]?.type, "delete_todo");
assert.equal(deleteActionPlan?.riskLevel, "medium");
assert.ok(deleteBody.actionPlanId);
await app.inject({ method: "POST", url: `/api/v1/agent/action-plans/${deleteBody.actionPlanId}/confirm` });
assert.equal(routeStore.todos.get("todo_seed_1")?.status, "archived", "confirmed Agent delete maps to archive");

const sessionHistoryResponse = await app.inject({ method: "GET", url: "/api/v1/agent/sessions/session_route_test" });
assert.equal(sessionHistoryResponse.statusCode, 200);
assert.ok(sessionHistoryResponse.json<{ messages: unknown[] }>().messages.length >= 6, "Agent session history should replay user and agent messages/cards");

await app.close();

console.log("agent routes extraction test passed");
