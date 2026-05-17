import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { AgentMessage } from "@/components/product/agent/AgentMessage"
import { AgentUnderstandingCard } from "@/components/product/agent/AgentUnderstandingCard"
import { AgentActionCard } from "@/components/product/agent/AgentActionCard"
import { AgentComposer } from "@/components/product/agent/AgentComposer"
import { DuplicateInlineCard } from "@/components/product/agent/DuplicateInlineCard"
import { ExecutionResultCard } from "@/components/product/agent/ExecutionResultCard"
import { TodoCandidateCard, type CandidateDraftPatch } from "@/components/product/agent/TodoCandidateCard"
import { ChatLayout } from "@/components/layout/ChatLayout"
import { useConfirmAgentActionPlanMutation, useReviseAgentActionPlanMutation, useSendAgentMessageMutation } from "@/features/agent/hooks"
import type { AgentActionPlan, AgentChatMessage, AgentPlannedAction, DuplicateMatch, ExtractionCandidate } from "@/features/agent/types"

const SESSION_ID = "session_web"

export default function AgentWorkspace({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate()
  const [chatInput, setChatInput] = useState("")
  const [messages, setMessages] = useState<AgentChatMessage[]>([])
  const [actionPlan, setActionPlan] = useState<AgentActionPlan | undefined>()
  const [candidates, setCandidates] = useState<ExtractionCandidate[]>([])
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([])
  const [duplicateDecisions, setDuplicateDecisions] = useState<Record<string, "skip" | "create_new">>({})
  const [executionResult, setExecutionResult] = useState<{ plan: AgentActionPlan; skippedDuplicates: DuplicateMatch[] } | undefined>()
  const sendAgentMessageMutation = useSendAgentMessageMutation()
  const confirmActionPlanMutation = useConfirmAgentActionPlanMutation()
  const reviseActionPlanMutation = useReviseAgentActionPlanMutation()

  function handleSubmit() {
    const message = chatInput.trim()
    if (!message || sendAgentMessageMutation.isPending) return
    setChatInput("")
    setExecutionResult(undefined)
    setDuplicateDecisions({})
    setMessages((current) => [...current, createMessage("user", message)])
    sendAgentMessageMutation.mutate(
      { sessionId: SESSION_ID, message },
      {
        onSuccess: (result) => {
          setMessages((current) => [...current, createMessage("agent", result.reply)])
          setActionPlan(result.actionPlan)
          setCandidates(result.candidates)
          setDuplicates(result.duplicates)
        },
        onError: (error) => {
          const content = error instanceof Error ? error.message : "Agent request failed."
          setMessages((current) => [...current, createMessage("agent", content)])
        },
      },
    )
  }

  function handleConfirmActionPlan() {
    if (!actionPlan || confirmActionPlanMutation.isPending) return
    confirmActionPlanMutation.mutate(actionPlan.id, {
      onSuccess: (confirmedPlan) => {
        setActionPlan(confirmedPlan)
        setExecutionResult({ plan: confirmedPlan, skippedDuplicates: getSkippedDuplicates(duplicates, duplicateDecisions) })
        setCandidates([])
        setDuplicates([])
        setMessages((current) => [...current, createMessage("agent", confirmedPlan.status === "executed" ? "已执行计划，Todo 列表已更新。" : "计划执行完成，但存在失败项，请查看结果。")])
      },
    })
  }

  function handleCandidateChange(candidateId: string, patch: CandidateDraftPatch) {
    setCandidates((current) => current.map((candidate) => candidate.id === candidateId ? applyCandidatePatch(candidate, patch) : candidate))
  }

  function handleApplyCandidateToPlan(candidateId: string) {
    const candidate = candidates.find((item) => item.id === candidateId)
    if (!candidate) return
    revisePlanWithCandidates(candidate.status === "duplicate" ? { ...duplicateDecisions, [candidate.id]: duplicateDecisions[candidate.id] ?? "skip" } : duplicateDecisions)
  }

  function handleConfirmDuplicate(duplicate: DuplicateMatch) {
    const key = getDuplicateDecisionKey(duplicate)
    const nextDecisions = { ...duplicateDecisions, [key]: "skip" as const }
    setDuplicateDecisions(nextDecisions)
    revisePlanWithCandidates(nextDecisions, "已确认疑似重复项不会新增；最终执行前仍需确认。")
  }

  function handleCreateDuplicateAsNew(duplicate: DuplicateMatch) {
    const key = getDuplicateDecisionKey(duplicate)
    const nextDecisions = { ...duplicateDecisions, [key]: "create_new" as const }
    setDuplicateDecisions(nextDecisions)
    revisePlanWithCandidates(nextDecisions, "已将疑似重复项改为仍然创建；最终执行前仍需确认。")
  }

  function handleEditDuplicateCandidate(duplicate: DuplicateMatch) {
    setMessages((current) => [...current, createMessage("agent", `请在 Candidate Todos 卡片中编辑「${duplicate.candidateTitle}」，然后点击 Apply edits to plan。`)]);
  }

  function revisePlanWithCandidates(decisions: Record<string, "skip" | "create_new">, successMessage?: string) {
    if (!actionPlan || actionPlan.status !== "pending_confirmation" || reviseActionPlanMutation.isPending) return
    const actions = rebuildCreateTodoActions(actionPlan.actions, candidates, duplicates, decisions)
    reviseActionPlanMutation.mutate(
      {
        planId: actionPlan.id,
        summary: `计划已更新：将创建 ${actions.filter((action) => action.type === "create_todo").length} 条 Todo，跳过 ${getSkippedDuplicates(duplicates, decisions).length} 条疑似重复。`,
        actions,
      },
      {
        onSuccess: (revisedPlan) => {
          setActionPlan(revisedPlan)
          if (successMessage) setMessages((current) => [...current, createMessage("agent", successMessage)])
        },
      },
    )
  }

  return (
    <ChatLayout
      compact={compact}
      header={(
        <div className="mx-auto flex w-full max-w-[var(--content-max-sm)] items-center gap-2">
          <span className="font-mono text-[var(--accent-strong)]">{'>'}_</span>
          <span className="text-sm font-semibold tracking-wide text-[var(--text-primary)]">Workspace</span>
        </div>
      )}
      composer={<AgentComposer value={chatInput} onChange={setChatInput} onSubmit={handleSubmit} disabled={sendAgentMessageMutation.isPending} />}
    >
      {messages.length === 0 && <AgentMessage role="agent">告诉我你想整理、查询或新增什么待办。涉及写入时，我会先生成 ActionPlan，等你确认后再执行。</AgentMessage>}
      {messages.map((message) => <AgentMessage key={message.id} role={message.role}>{message.content}</AgentMessage>)}
      {actionPlan && <div className="flex flex-col items-start gap-1"><AgentUnderstandingCard text={actionPlan.understandingText} summary={actionPlan.summary} /></div>}
      {candidates.length > 0 && <div className="flex flex-col items-start gap-1"><TodoCandidateCard candidates={candidates} duplicates={duplicates} isApplying={reviseActionPlanMutation.isPending} onCandidateChange={handleCandidateChange} onApplyCandidate={handleApplyCandidateToPlan} /></div>}
      {duplicates.map((duplicate) => (
        <div key={`${duplicate.candidateTitle}-${duplicate.existingTodoId ?? duplicate.existingTitle}`} className="flex flex-col items-start gap-1">
          <DuplicateInlineCard candidateTitle={duplicate.candidateTitle} existingTitle={duplicate.existingTitle} similarity={Math.round(duplicate.similarity * 100)} reason={duplicate.reason} decision={duplicateDecisions[getDuplicateDecisionKey(duplicate)]} isUpdating={reviseActionPlanMutation.isPending} onConfirmDuplicate={() => handleConfirmDuplicate(duplicate)} onCreateNew={() => handleCreateDuplicateAsNew(duplicate)} onEditCandidate={() => handleEditDuplicateCandidate(duplicate)} />
        </div>
      ))}
      {actionPlan && <div className="mt-4 flex flex-col items-start gap-1"><AgentActionCard title="准备执行" riskLabel={actionPlan.riskLevel} actions={actionPlan.actions} status={actionPlan.status} isConfirming={confirmActionPlanMutation.isPending} onConfirm={handleConfirmActionPlan} /></div>}
      {executionResult && <div className="mt-4 flex flex-col items-start gap-1"><ExecutionResultCard plan={executionResult.plan} skippedDuplicates={executionResult.skippedDuplicates} onViewTodos={() => navigate("/todos")} /></div>}
    </ChatLayout>
  )
}

function applyCandidatePatch(candidate: ExtractionCandidate, patch: CandidateDraftPatch): ExtractionCandidate {
  return {
    ...candidate,
    title: patch.title ?? candidate.title,
    description: patch.description ?? candidate.description,
    priorityGuess: patch.priorityCode ? { id: `priority_${patch.priorityCode}`, code: patch.priorityCode, name: patch.priorityCode, rank: priorityRank(patch.priorityCode) } : candidate.priorityGuess,
    typeGuess: patch.typeName !== undefined ? { id: `type_${patch.typeName.trim() || "整理"}`, name: patch.typeName.trim() || "整理" } : candidate.typeGuess,
  }
}

function rebuildCreateTodoActions(existingActions: AgentPlannedAction[], candidates: ExtractionCandidate[], duplicates: DuplicateMatch[], decisions: Record<string, "skip" | "create_new">): AgentPlannedAction[] {
  const preservedActions = existingActions.filter((action) => action.type !== "create_todo")
  const createActions = candidates
    .filter((candidate) => shouldCreateCandidate(candidate, duplicates, decisions))
    .map((candidate) => buildCreateTodoAction(candidate, existingActions))
  return [...preservedActions, ...createActions]
}

function shouldCreateCandidate(candidate: ExtractionCandidate, duplicates: DuplicateMatch[], decisions: Record<string, "skip" | "create_new">): boolean {
  const candidateDuplicates = getDuplicatesForCandidate(candidate, duplicates)
  if (candidateDuplicates.length === 0) return true
  return candidateDuplicates.some((duplicate) => decisions[getDuplicateDecisionKey(duplicate)] === "create_new")
}

function buildCreateTodoAction(candidate: ExtractionCandidate, existingActions: AgentPlannedAction[]): AgentPlannedAction {
  const existingAction = findExistingCreateAction(candidate, existingActions)
  const priorityCode = toPriorityCode(candidate.priorityGuess?.code)
  const typeName = candidate.typeGuess?.name?.trim() || "整理"
  return {
    id: existingAction?.id ?? createLocalActionId(candidate.id),
    type: "create_todo",
    previewText: `新增：${candidate.title.trim()}`,
    payload: {
      candidateId: candidate.id,
      title: candidate.title.trim(),
      description: candidate.description?.trim() || undefined,
      priority: priorityCode,
      type: typeName,
      sourceRawText: candidate.rawText,
      sourceSessionId: SESSION_ID,
    },
    requiresReview: false,
    status: "pending",
  }
}

function findExistingCreateAction(candidate: ExtractionCandidate, actions: AgentPlannedAction[]): AgentPlannedAction | undefined {
  return actions.find((action) => action.type === "create_todo" && (action.payload?.candidateId === candidate.id || action.payload?.title === candidate.title || action.previewText === `新增：${candidate.title}`))
}

function getSkippedDuplicates(duplicates: DuplicateMatch[], decisions: Record<string, "skip" | "create_new">): DuplicateMatch[] {
  return duplicates.filter((duplicate) => decisions[getDuplicateDecisionKey(duplicate)] !== "create_new")
}

function getDuplicatesForCandidate(candidate: ExtractionCandidate, duplicates: DuplicateMatch[]): DuplicateMatch[] {
  return duplicates.filter((duplicate) => duplicate.candidateId === candidate.id || duplicate.candidateTitle === candidate.title)
}

function getDuplicateDecisionKey(duplicate: DuplicateMatch): string {
  return duplicate.candidateId ?? `${duplicate.candidateTitle}:${duplicate.existingTodoId ?? duplicate.existingTitle}`
}

function toPriorityCode(value: string | undefined): "P1" | "P2" | "P3" | "P4" {
  if (value === "P1" || value === "P2" || value === "P3" || value === "P4") return value
  return "P3"
}

function priorityRank(priority: "P1" | "P2" | "P3" | "P4"): number {
  switch (priority) {
    case "P1": return 1
    case "P2": return 2
    case "P3": return 3
    case "P4": return 4
  }
}

function createLocalActionId(candidateId: string): string {
  return `action_local_${candidateId}_${Date.now()}`
}

function createMessage(role: AgentChatMessage["role"], content: string): AgentChatMessage {
  return {
    id: `message_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    role,
    content,
    createdAt: new Date().toISOString(),
  }
}
