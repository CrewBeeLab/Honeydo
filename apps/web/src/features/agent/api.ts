import type { AgentActionPlan as ApiAgentActionPlan, AgentAction as ApiAgentAction, ChatMessage as ApiChatMessage, ChatSession as ApiChatSession, DedupeDecisionRecord, DuplicateMatch as ApiDuplicateMatch, TodoCandidate as ApiTodoCandidate, TodoItem as ApiTodoItem } from "@planbee/shared"
import { apiClient } from "@/lib/api-client"
import type { WorkItem } from "@/types"
import type { AgentActionPlan, AgentChatMessage, AgentDocPreview, AgentPlannedAction, AgentTargetSelection, AgentUnderstandingPrompt, DuplicateMatch, ExtractionCandidate } from "./types"

interface AgentMessageResponse {
  sessionId: string;
  reply: string;
  cards: Array<{ type: string; payload: unknown }>;
  actionPlanId?: string;
}

export interface SendAgentMessageInput {
  sessionId: string;
  message: string;
  confirmedUnderstanding?: boolean;
}

export interface SendAgentMessageResult {
  reply: string;
  actionPlan?: AgentActionPlan;
  candidates: ExtractionCandidate[];
  duplicates: DuplicateMatch[];
  docPreview?: AgentDocPreview;
  understandingPrompt?: AgentUnderstandingPrompt;
  targetSelection?: AgentTargetSelection;
}

export interface AgentSessionSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export interface ReviseAgentActionPlanInput {
  planId: string;
  summary?: string;
  understandingText?: string;
  actions: AgentPlannedAction[];
  dedupeDecisions?: DedupeDecisionRecord[];
  feedback?: AgentPlanRevisionFeedback;
}

export interface AgentPlanRevisionFeedback {
  messageType: "correction" | "clarification";
  content: string;
  payload: {
    correctionType: "candidate_edit" | "candidate_decision" | "duplicate_decision" | "target_selection" | "action_plan_revision";
    targetCardId?: string;
    originalUnderstandingId?: string;
    affectedActionIds?: string[];
    userIntentText: string;
  };
}

export interface AgentSessionHistory {
  id: string;
  messages: AgentChatMessage[];
  actionPlan?: AgentActionPlan;
  candidates: ExtractionCandidate[];
  duplicates: DuplicateMatch[];
  docPreview?: AgentDocPreview;
  executionResult?: { plan: AgentActionPlan; skippedDuplicates: DuplicateMatch[] };
  understandingPrompt?: AgentUnderstandingPrompt;
  targetSelection?: AgentTargetSelection;
}

interface AgentSessionResponse extends ApiChatSession {
  messages: ApiChatMessage[];
  actionPlan?: ApiAgentActionPlan;
  candidates?: ApiTodoCandidate[];
  duplicates?: ApiDuplicateMatch[];
  docPreview?: AgentDocPreview;
  executionResult?: { plan?: ApiAgentActionPlan; skippedDuplicates?: ApiDuplicateMatch[] };
  understandingPrompt?: unknown;
  targetSelection?: unknown;
}

export async function getAgentSession(sessionId: string): Promise<AgentSessionHistory> {
  const response = await apiClient<AgentSessionResponse>(`/agent/sessions/${sessionId}`)
  const candidates = (response.candidates ?? []).filter(isApiTodoCandidate)
  return {
    id: response.id,
    messages: response.messages.map(mapApiChatMessageToAgentMessage),
    actionPlan: response.actionPlan ? mapApiActionPlan(response.actionPlan) : undefined,
    candidates: candidates.map(mapApiCandidate),
    duplicates: (response.duplicates ?? []).filter(isApiDuplicateMatch).map((match) => mapApiDuplicate(match, candidates)),
    docPreview: response.docPreview,
    understandingPrompt: getUnderstandingPromptFromPayload(response.understandingPrompt),
    targetSelection: getTargetSelectionFromPayload(response.targetSelection),
    executionResult: response.executionResult?.plan ? {
      plan: mapApiActionPlan(response.executionResult.plan),
      skippedDuplicates: (response.executionResult.skippedDuplicates ?? []).filter(isApiDuplicateMatch).map((match) => mapApiDuplicate(match, candidates)),
    } : undefined,
  }
}

export async function listAgentSessions(): Promise<AgentSessionSummary[]> {
  const response = await apiClient<{ items: ApiChatSession[] }>("/agent/sessions")
  return response.items.map((session) => ({ id: session.id, title: session.title, updatedAt: session.updatedAt }))
}

export async function createAgentSession(): Promise<AgentSessionSummary> {
  const session = await apiClient<ApiChatSession>("/agent/sessions", { method: "POST" })
  return { id: session.id, title: session.title, updatedAt: session.updatedAt }
}

export async function sendAgentMessage(input: SendAgentMessageInput): Promise<SendAgentMessageResult> {
  const response = await apiClient<AgentMessageResponse>(`/agent/sessions/${input.sessionId}/messages`, {
    method: "POST",
    body: JSON.stringify({ message: input.message, confirmedUnderstanding: input.confirmedUnderstanding }),
  })
  const actionPlan = response.cards.find((card) => card.type === "action_plan")?.payload
  const candidatePayload = response.cards.find((card) => card.type === "candidate_todo")?.payload
  const duplicatePayload = response.cards.find((card) => card.type === "duplicate_check")?.payload
  const docPreviewPayload = response.cards.find((card) => card.type === "doc_preview")?.payload
  const understandingPayload = response.cards.find((card) => card.type === "understanding_prompt")?.payload
  const targetSelectionPayload = response.cards.find((card) => card.type === "target_selection")?.payload
  const candidates = getCandidatesFromPayload(candidatePayload)
  return {
    reply: response.reply,
    actionPlan: isApiActionPlan(actionPlan) ? mapApiActionPlan(actionPlan) : undefined,
    candidates: candidates.map(mapApiCandidate),
    duplicates: getDuplicatesFromPayload(duplicatePayload).map((match) => mapApiDuplicate(match, candidates)),
    docPreview: getDocPreviewFromPayload(docPreviewPayload),
    understandingPrompt: getUnderstandingPromptFromPayload(understandingPayload),
    targetSelection: getTargetSelectionFromPayload(targetSelectionPayload),
  }
}

export async function confirmAgentActionPlan(planId: string): Promise<AgentActionPlan> {
  const plan = await apiClient<ApiAgentActionPlan>(`/agent/action-plans/${planId}/confirm`, { method: "POST" })
  return mapApiActionPlan(plan)
}

export async function cancelAgentActionPlan(planId: string): Promise<AgentActionPlan> {
  const plan = await apiClient<ApiAgentActionPlan>(`/agent/action-plans/${planId}/cancel`, { method: "POST" })
  return mapApiActionPlan(plan)
}

export async function reviseAgentActionPlan(input: ReviseAgentActionPlanInput): Promise<AgentActionPlan> {
  const plan = await apiClient<ApiAgentActionPlan>(`/agent/action-plans/${input.planId}/revise`, {
    method: "POST",
    body: JSON.stringify({
      summary: input.summary,
      understanding: input.understandingText,
      actions: input.actions.map(mapPlannedActionToApiAction),
      dedupeDecisions: input.dedupeDecisions,
      feedback: input.feedback,
    }),
  })
  return mapApiActionPlan(plan)
}

function mapApiChatMessageToAgentMessage(message: ApiChatMessage): AgentChatMessage {
  return {
    id: message.id,
    role: message.role === "user" || message.role === "system" ? message.role : "agent",
    content: message.content,
    createdAt: message.createdAt,
  }
}

function mapApiActionPlan(plan: ApiAgentActionPlan): AgentActionPlan {
  return {
    id: plan.id,
    workspaceId: plan.workspaceId,
    userId: "current-user",
    userMessage: plan.userMessage,
    understandingText: plan.understanding,
    summary: plan.summary,
    riskLevel: plan.riskLevel,
    requiresConfirmation: plan.requiresConfirmation,
    status: plan.status,
    createdAt: plan.createdAt,
    actions: plan.actions.map((action, index) => ({
      id: action.id ?? `${action.type}_${index}`,
      type: action.type,
      targetId: action.targetId,
      previewText: action.previewText,
      payload: action.payload,
      requiresReview: action.type !== "create_todo",
      status: action.status,
      result: action.result,
      error: action.error,
    })),
  }
}

function mapPlannedActionToApiAction(action: AgentPlannedAction): ApiAgentAction {
  return {
    id: action.id,
    type: toApiAgentActionType(action.type),
    targetId: action.targetId,
    previewText: action.previewText,
    payload: action.payload ?? {},
    status: action.status,
    error: action.error,
  }
}

function toApiAgentActionType(type: string): ApiAgentAction["type"] {
  switch (type) {
    case "create_todo":
    case "update_todo":
    case "complete_todo":
    case "archive_todo":
    case "delete_todo":
    case "merge_todos":
    case "link_doc":
    case "unlink_doc":
    case "create_doc":
    case "update_doc":
      return type
    default:
      return "create_todo"
  }
}

function mapApiCandidate(candidate: ApiTodoCandidate): ExtractionCandidate {
  return {
    id: candidate.id,
    workspaceId: "default",
    kind: "todo",
    title: candidate.title,
    description: candidate.description,
    priorityGuess: candidate.priority ? { id: `priority_${candidate.priority}`, code: candidate.priority, name: candidate.priority, rank: priorityRank(candidate.priority) } : undefined,
    typeGuess: candidate.type ? { id: `type_${candidate.type}`, name: candidate.type } : undefined,
    rawText: candidate.sourceRawText,
    dueAt: candidate.dueAt,
    confidence: candidate.confidence,
    status: candidate.status === "duplicate" ? "duplicate" : candidate.status,
    createdAt: new Date().toISOString(),
  }
}

function mapApiDuplicate(match: ApiDuplicateMatch, candidates: ApiTodoCandidate[]): DuplicateMatch {
  const candidate = candidates.find((item) => item.duplicateMatches?.some((duplicate) => duplicate.existingTodoId === match.existingTodoId))
  return {
    candidateId: candidate?.id,
    candidateTitle: candidate?.title ?? "候选待办",
    existingTodoId: match.existingTodoId,
    existingTitle: match.existingTitle ?? match.existingTodoId,
    similarity: match.similarity,
    reason: match.reason,
    matchedFields: match.matchedFields,
    suggestedAction: match.suggestedAction,
  }
}

function getCandidatesFromPayload(payload: unknown): ApiTodoCandidate[] {
  if (!payload || typeof payload !== "object") return []
  const value = payload as { candidates?: unknown }
  return Array.isArray(value.candidates) ? value.candidates.filter(isApiTodoCandidate) : []
}

function getDuplicatesFromPayload(payload: unknown): ApiDuplicateMatch[] {
  if (!payload || typeof payload !== "object") return []
  const value = payload as { matches?: unknown }
  return Array.isArray(value.matches) ? value.matches.filter(isApiDuplicateMatch) : []
}

function getDocPreviewFromPayload(payload: unknown): AgentDocPreview | undefined {
  if (!payload || typeof payload !== "object") return undefined
  const value = payload as { title?: unknown; markdown?: unknown; content?: unknown }
  const markdown = typeof value.markdown === "string" ? value.markdown : typeof value.content === "string" ? value.content : undefined
  return typeof value.title === "string" && markdown ? { title: value.title, markdown } : undefined
}

function getUnderstandingPromptFromPayload(payload: unknown): AgentUnderstandingPrompt | undefined {
  if (!payload || typeof payload !== "object") return undefined
  const value = payload as { text?: unknown; sourceRawText?: unknown; nextAction?: unknown; databaseImpact?: unknown }
  if (typeof value.text !== "string" || typeof value.sourceRawText !== "string") return undefined
  return { text: value.text, sourceRawText: value.sourceRawText, nextAction: typeof value.nextAction === "string" ? value.nextAction : undefined, databaseImpact: value.databaseImpact === true }
}

function getTargetSelectionFromPayload(payload: unknown): AgentTargetSelection | undefined {
  if (!payload || typeof payload !== "object") return undefined
  const value = payload as { todos?: unknown; originalMessage?: unknown; intentType?: unknown }
  if (!Array.isArray(value.todos) || typeof value.originalMessage !== "string" || typeof value.intentType !== "string") return undefined
  return { originalMessage: value.originalMessage, intentType: value.intentType, todos: value.todos.filter(isApiTodoItem).map(mapApiTodoToWorkItem) }
}

function isApiTodoItem(value: unknown): value is ApiTodoItem {
  if (!value || typeof value !== "object") return false
  const todo = value as Partial<ApiTodoItem>
  return typeof todo.id === "string" && typeof todo.title === "string" && typeof todo.status === "string" && typeof todo.priority === "string" && typeof todo.type === "string"
}

function mapApiTodoToWorkItem(todo: ApiTodoItem): WorkItem {
  return {
    id: todo.id,
    workspaceId: todo.workspaceId,
    kind: "todo",
    title: todo.title,
    description: todo.description,
    status: todo.status,
    priority: { id: `priority_${todo.priority}`, code: todo.priority, name: todo.priority, rank: priorityRank(todo.priority) },
    type: { id: `type_${todo.type}`, name: todo.type },
    dueAt: todo.dueAt,
    links: todo.links,
    linkedDocIds: todo.linkedDocIds,
    sourceRawText: todo.sourceRawText,
    sourceSessionId: todo.sourceSessionId,
    sourceDocId: todo.sourceDocId,
    createdVia: todo.createdVia,
    createdAt: todo.createdAt,
    updatedAt: todo.updatedAt,
    completedAt: todo.completedAt,
    archivedAt: todo.archivedAt,
  }
}

function isApiTodoCandidate(value: unknown): value is ApiTodoCandidate {
  if (!value || typeof value !== "object") return false
  const candidate = value as Partial<ApiTodoCandidate>
  return typeof candidate.id === "string" && typeof candidate.title === "string" && typeof candidate.sourceRawText === "string" && typeof candidate.confidence === "number"
}

function isApiDuplicateMatch(value: unknown): value is ApiDuplicateMatch {
  if (!value || typeof value !== "object") return false
  const match = value as Partial<ApiDuplicateMatch>
  return typeof match.existingTodoId === "string" && typeof match.similarity === "number" && typeof match.reason === "string"
}

function priorityRank(priority: ApiTodoCandidate["priority"]): number {
  switch (priority) {
    case "P1": return 1
    case "P2": return 2
    case "P3": return 3
    case "P4": return 4
    default: return 99
  }
}

function isApiActionPlan(value: unknown): value is ApiAgentActionPlan {
  if (!value || typeof value !== "object") return false
  const candidate = value as Partial<ApiAgentActionPlan>
  return typeof candidate.id === "string" && Array.isArray(candidate.actions) && typeof candidate.understanding === "string"
}
