import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { CheckCircle2, Circle, Loader2, ShieldCheck } from "lucide-react"
import { AgentMessage } from "@/components/product/agent/AgentMessage"
import { AgentUnderstandingCard } from "@/components/product/agent/AgentUnderstandingCard"
import { AgentActionCard } from "@/components/product/agent/AgentActionCard"
import { AgentComposer } from "@/components/product/agent/AgentComposer"
import { AgentTargetSelectionCard } from "@/components/product/agent/AgentTargetSelectionCard"
import { DuplicateInlineCard } from "@/components/product/agent/DuplicateInlineCard"
import { ExecutionResultCard } from "@/components/product/agent/ExecutionResultCard"
import { TodoCandidateCard, type CandidateDraftPatch } from "@/components/product/agent/TodoCandidateCard"
import { DocPreviewCard } from "@/components/product/docs/DocPreviewCard"
import { ChatLayout } from "@/components/layout/ChatLayout"
import { useAgentSessionQuery, useAgentSessionsQuery, useCancelAgentActionPlanMutation, useConfirmAgentActionPlanMutation, useCreateAgentSessionMutation, useReviseAgentActionPlanMutation, useSendAgentMessageMutation } from "@/features/agent/hooks"
import { useCreateDocMutation } from "@/features/docs/hooks"
import type { AgentPlanRevisionFeedback } from "@/features/agent/api"
import type { AgentActionPlan, AgentChatMessage, AgentPlannedAction, AgentTargetSelection, AgentUnderstandingPrompt, DuplicateMatch, ExtractionCandidate } from "@/features/agent/types"
import type { WorkItem } from "@/types"
import { applyCandidatePatch, buildDedupeDecisionRecords, getDuplicateDecisionKey, getSkippedDuplicates, rebuildCreateTodoActions } from "@/features/agent/action-plan-draft"
import { formatAgentMessageFailure } from "@/features/agent/error-copy"

const DEFAULT_SESSION_ID = "session_web"
const AGENT_PROMPT_SUGGESTIONS = [
  "有哪些 P1 待办？",
  "帮我把这段会议记录整理成待办",
  "把重复项仍然创建为新待办",
]

type RevisionFeedbackDraft = {
  correctionType: AgentPlanRevisionFeedback["payload"]["correctionType"];
  content: string;
  targetCardId?: string;
  messageType?: AgentPlanRevisionFeedback["messageType"];
}

export default function AgentWorkspace({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate()
  const scrollAnchorRef = useRef<HTMLDivElement>(null)
  const [sessionId, setSessionId] = useState(DEFAULT_SESSION_ID)
  const [chatInput, setChatInput] = useState("")
  const [composerError, setComposerError] = useState<string | undefined>()
  const [messages, setMessages] = useState<AgentChatMessage[]>([])
  const [actionPlan, setActionPlan] = useState<AgentActionPlan | undefined>()
  const [candidates, setCandidates] = useState<ExtractionCandidate[]>([])
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([])
  const [duplicateDecisions, setDuplicateDecisions] = useState<Record<string, "skip" | "create_new">>({})
  const [candidateDecisions, setCandidateDecisions] = useState<Record<string, "create" | "skip">>({})
  const [executionResult, setExecutionResult] = useState<{ plan: AgentActionPlan; skippedDuplicates: DuplicateMatch[] } | undefined>()
  const [savedSummaryDocTitle, setSavedSummaryDocTitle] = useState<string | undefined>()
  const [summaryDocError, setSummaryDocError] = useState<string | undefined>()
  const [docDraft, setDocDraft] = useState<{ title: string; markdown: string } | undefined>()
  const [docDraftError, setDocDraftError] = useState<string | undefined>()
  const [secondConfirmationArmed, setSecondConfirmationArmed] = useState(false)
  const [understandingPrompt, setUnderstandingPrompt] = useState<AgentUnderstandingPrompt | undefined>()
  const [targetSelection, setTargetSelection] = useState<AgentTargetSelection | undefined>()
  const agentSessionsQuery = useAgentSessionsQuery()
  const agentSessionQuery = useAgentSessionQuery(sessionId)
  const sendAgentMessageMutation = useSendAgentMessageMutation()
  const createAgentSessionMutation = useCreateAgentSessionMutation()
  const confirmActionPlanMutation = useConfirmAgentActionPlanMutation()
  const cancelActionPlanMutation = useCancelAgentActionPlanMutation()
  const reviseActionPlanMutation = useReviseAgentActionPlanMutation()
  const createDocMutation = useCreateDocMutation()
  const isAgentBusy = sendAgentMessageMutation.isPending || confirmActionPlanMutation.isPending || reviseActionPlanMutation.isPending || cancelActionPlanMutation.isPending
  const agentStatus = getAgentStatus(sendAgentMessageMutation.isPending, reviseActionPlanMutation.isPending, confirmActionPlanMutation.isPending, actionPlan?.status, cancelActionPlanMutation.isPending)

  useEffect(() => {
    scrollAnchorRef.current?.scrollIntoView({ block: "end", behavior: "smooth" })
  }, [messages.length, actionPlan?.status, candidates.length, duplicates.length, executionResult?.plan.id, isAgentBusy])

  useEffect(() => {
    setMessages([])
    setActionPlan(undefined)
    setCandidates([])
    setDuplicates([])
    setDuplicateDecisions({})
    setCandidateDecisions({})
    setExecutionResult(undefined)
    setDocDraft(undefined)
    setSecondConfirmationArmed(false)
    setUnderstandingPrompt(undefined)
    setTargetSelection(undefined)
  }, [sessionId])

  useEffect(() => {
    if (agentSessionQuery.data?.messages) {
      setMessages(agentSessionQuery.data.messages)
      setActionPlan(agentSessionQuery.data.actionPlan)
      setCandidates(agentSessionQuery.data.candidates)
      setDuplicates(agentSessionQuery.data.duplicates)
      setDocDraft(agentSessionQuery.data.docPreview)
      setExecutionResult(agentSessionQuery.data.executionResult)
      setUnderstandingPrompt(agentSessionQuery.data.understandingPrompt)
      setTargetSelection(agentSessionQuery.data.targetSelection)
    }
  }, [agentSessionQuery.data?.id])

  function handleNewSession() {
    if (createAgentSessionMutation.isPending) return
    createAgentSessionMutation.mutate(undefined, {
      onSuccess: (session) => setSessionId(session.id),
    })
  }

  function handleSubmit(options: { message?: string; confirmedUnderstanding?: boolean; echoUser?: boolean } = {}) {
    const message = (options.message ?? chatInput).trim()
    if (!message || isAgentBusy) return
    const userMessage = createMessage("user", message)
    setComposerError(undefined)
    if (!options.message) setChatInput("")
    setExecutionResult(undefined)
    setSavedSummaryDocTitle(undefined)
    setSummaryDocError(undefined)
    setDocDraft(undefined)
    setDocDraftError(undefined)
    setSecondConfirmationArmed(false)
    setUnderstandingPrompt(undefined)
    setTargetSelection(undefined)
    setDuplicateDecisions({})
    setCandidateDecisions({})
    if (options.echoUser !== false) setMessages((current) => [...current, userMessage])
    sendAgentMessageMutation.mutate(
      { sessionId, message, confirmedUnderstanding: options.confirmedUnderstanding },
      {
        onSuccess: (result) => {
          setMessages((current) => [...current, createMessage("agent", result.reply)])
          setActionPlan(result.actionPlan)
          setCandidates(result.candidates)
          setDuplicates(result.duplicates)
          setCandidateDecisions(Object.fromEntries(result.candidates.map((candidate) => [candidate.id, "create" as const])))
          setDocDraft(result.docPreview)
          setUnderstandingPrompt(result.understandingPrompt)
          setTargetSelection(result.targetSelection)
        },
        onError: (error) => {
          if (options.echoUser !== false) setMessages((current) => current.filter((item) => item.id !== userMessage.id))
          setChatInput(message)
          setComposerError(formatAgentMessageFailure(error))
        },
      },
    )
  }

  function handleComposerChange(nextValue: string) {
    setChatInput(nextValue)
    if (composerError) setComposerError(undefined)
  }

  function handleSuggestionSelect(suggestion: string) {
    setChatInput(suggestion)
    setComposerError(undefined)
  }

  function handleConfirmActionPlan() {
    if (!actionPlan || confirmActionPlanMutation.isPending) return
    if (requiresSecondConfirmation(actionPlan) && !secondConfirmationArmed) {
      setSecondConfirmationArmed(true)
      setMessages((current) => [...current, createMessage("system", "该 ActionPlan 包含高风险操作。请在确认卡中再次点击确认执行；第一次点击不会写入数据。")])
      return
    }
    confirmActionPlanMutation.mutate(actionPlan.id, {
      onSuccess: (confirmedPlan) => {
        setActionPlan(confirmedPlan)
        setExecutionResult({ plan: confirmedPlan, skippedDuplicates: getSkippedDuplicates(duplicates, duplicateDecisions) })
        setCandidates([])
        setDuplicates([])
        setSecondConfirmationArmed(false)
        setMessages((current) => [...current, createMessage("agent", confirmedPlan.status === "executed" ? "已执行计划，Todo 列表已更新。" : "计划执行完成，但存在失败项，请查看结果。")])
      },
      onError: (error) => {
        const content = error instanceof Error ? error.message : "ActionPlan confirmation failed."
        setMessages((current) => [...current, createMessage("system", `${content} 你可以重试或取消计划。`)])
      },
    })
  }

  function handleCancelActionPlan() {
    if (!actionPlan || actionPlan.status !== "pending_confirmation" || cancelActionPlanMutation.isPending) return
    cancelActionPlanMutation.mutate(actionPlan.id, {
      onSuccess: (cancelledPlan) => {
        setActionPlan(cancelledPlan)
        setCandidates([])
        setDuplicates([])
        setDuplicateDecisions({})
        setCandidateDecisions({})
        setExecutionResult(undefined)
        setSavedSummaryDocTitle(undefined)
        setSummaryDocError(undefined)
        setSecondConfirmationArmed(false)
        setMessages((current) => [...current, createMessage("agent", "已取消该 ActionPlan；没有写入任何 Todo。")])
      },
    })
  }

  function handleContinueUnderstanding() {
    if (!understandingPrompt) return
    handleSubmit({ message: understandingPrompt.sourceRawText, confirmedUnderstanding: true, echoUser: false })
  }

  function handleCancelUnderstanding() {
    setUnderstandingPrompt(undefined)
    setMessages((current) => [...current, createMessage("agent", "已取消本次分析；没有写入任何 Todo。")])
  }

  function handleSelectTarget(todo: WorkItem) {
    if (!targetSelection) return
    const resolvedMessage = `${targetSelection.originalMessage}\n目标 Todo：${todo.title}`
    handleSubmit({ message: resolvedMessage, confirmedUnderstanding: true })
  }

  function handleViewTodo(todoId: string) {
    navigate(`/todos?todoId=${encodeURIComponent(todoId)}`)
  }

  function handleViewDoc(docId: string) {
    navigate(`/docs?docId=${encodeURIComponent(docId)}`)
  }

  function handleSaveExecutionSummary() {
    if (!executionResult || createDocMutation.isPending || savedSummaryDocTitle) return
    setSummaryDocError(undefined)
    const title = buildAgentSummaryTitle(executionResult.plan)
    createDocMutation.mutate(
      {
        title,
        content: buildAgentSummaryMarkdown(executionResult.plan, executionResult.skippedDuplicates),
        sourceType: "agent_chat",
        sourceSessionId: sessionId,
      },
      {
        onSuccess: (doc) => {
          setSavedSummaryDocTitle(doc.title)
          setMessages((current) => [...current, createMessage("system", `Agent Summary saved to Docs: ${doc.title}`)])
        },
        onError: (error) => {
          setSummaryDocError(error instanceof Error ? error.message : "Agent Summary save failed.")
        },
      },
    )
  }

  function handleSaveDocDraft() {
    if (!docDraft || createDocMutation.isPending || !docDraft.title.trim()) return
    setDocDraftError(undefined)
    createDocMutation.mutate(
      { title: docDraft.title.trim(), content: docDraft.markdown, sourceType: "agent_chat", sourceSessionId: sessionId },
      {
        onSuccess: (doc) => {
          setDocDraft(undefined)
          setMessages((current) => [...current, createMessage("system", `Agent Markdown draft saved to Docs: ${doc.title}`)])
        },
        onError: (error) => setDocDraftError(error instanceof Error ? error.message : "Doc draft save failed."),
      },
    )
  }

  function handleRetryFromExecutionResult() {
    if (!executionResult) return
    setChatInput(executionResult.plan.userMessage)
    setActionPlan(undefined)
    setCandidates([])
    setDuplicates([])
    setDuplicateDecisions({})
    setCandidateDecisions({})
    setExecutionResult(undefined)
    setSavedSummaryDocTitle(undefined)
    setSummaryDocError(undefined)
    setSecondConfirmationArmed(false)
    setMessages((current) => [...current, createMessage("system", "已把原始请求放回输入框，请修改后重新发送。")])
  }

  function handleCandidateChange(candidateId: string, patch: CandidateDraftPatch) {
    setCandidates((current) => current.map((candidate) => candidate.id === candidateId ? applyCandidatePatch(candidate, patch) : candidate))
  }

  function handleApplyCandidateToPlan(candidateId: string) {
    const candidate = candidates.find((item) => item.id === candidateId)
    if (!candidate) return
    revisePlanWithCandidates(
      candidate.status === "duplicate" ? { ...duplicateDecisions, [candidate.id]: duplicateDecisions[candidate.id] ?? "skip" } : duplicateDecisions,
      candidateDecisions,
      { correctionType: "candidate_edit", targetCardId: candidate.id, content: `请按我编辑后的候选「${candidate.title}」更新计划。` },
      "已按候选编辑更新计划；最终执行前仍需确认。",
    )
  }

  function handleSkipCandidate(candidateId: string) {
    const nextDecisions = { ...candidateDecisions, [candidateId]: "skip" as const }
    setCandidateDecisions(nextDecisions)
    revisePlanWithCandidates(duplicateDecisions, nextDecisions, { correctionType: "candidate_decision", targetCardId: candidateId, content: "这条候选不需要创建，请从计划中跳过。" }, "已将该候选标记为跳过；最终执行前仍需确认。")
  }

  function handleIncludeCandidate(candidateId: string) {
    const nextDecisions = { ...candidateDecisions, [candidateId]: "create" as const }
    setCandidateDecisions(nextDecisions)
    revisePlanWithCandidates(duplicateDecisions, nextDecisions, { correctionType: "candidate_decision", targetCardId: candidateId, content: "这条候选仍然需要创建，请重新纳入计划。" }, "已将该候选重新纳入创建计划；最终执行前仍需确认。")
  }

  function handleConfirmDuplicate(duplicate: DuplicateMatch) {
    const key = getDuplicateDecisionKey(duplicate)
    const nextDecisions = { ...duplicateDecisions, [key]: "skip" as const }
    setDuplicateDecisions(nextDecisions)
    revisePlanWithCandidates(nextDecisions, candidateDecisions, { correctionType: "duplicate_decision", targetCardId: key, content: `「${duplicate.candidateTitle}」确认重复，不要新增。` }, "已确认疑似重复项不会新增；最终执行前仍需确认。")
  }

  function handleCreateDuplicateAsNew(duplicate: DuplicateMatch) {
    const key = getDuplicateDecisionKey(duplicate)
    const nextDecisions = { ...duplicateDecisions, [key]: "create_new" as const }
    setDuplicateDecisions(nextDecisions)
    revisePlanWithCandidates(nextDecisions, candidateDecisions, { correctionType: "duplicate_decision", targetCardId: key, content: `「${duplicate.candidateTitle}」不是重复，仍然创建新待办。` }, "已将疑似重复项改为仍然创建；最终执行前仍需确认。")
  }

  function handleEditDuplicateCandidate(duplicate: DuplicateMatch) {
    setMessages((current) => [...current, createMessage("agent", `请在 Candidate Todos 卡片中编辑「${duplicate.candidateTitle}」，然后点击 Apply edits to plan。`)]);
  }

  function revisePlanWithCandidates(decisions: Record<string, "skip" | "create_new">, candidatePlanDecisions: Record<string, "create" | "skip">, feedbackDraft: RevisionFeedbackDraft, successMessage?: string) {
    if (!actionPlan || actionPlan.status !== "pending_confirmation" || reviseActionPlanMutation.isPending) return
    const actions = rebuildCreateTodoActions(actionPlan.actions, candidates, duplicates, decisions, candidatePlanDecisions, sessionId)
    const feedback = buildRevisionFeedback(feedbackDraft, actions)
    setMessages((current) => [...current, createMessage("user", feedback.content)])
    reviseActionPlanMutation.mutate(
      {
        planId: actionPlan.id,
        summary: `计划已更新：将创建 ${actions.filter((action) => action.type === "create_todo").length} 条 Todo，跳过 ${getSkippedDuplicates(duplicates, decisions).length} 条疑似重复。`,
        actions,
        dedupeDecisions: buildDedupeDecisionRecords(actionPlan.id, duplicates, decisions),
        feedback,
      },
      {
        onSuccess: (revisedPlan) => {
          setActionPlan(revisedPlan)
          setSecondConfirmationArmed(false)
          if (successMessage) setMessages((current) => [...current, createMessage("agent", successMessage)])
        },
      },
    )
  }

  return (
    <ChatLayout
      compact={compact}
      header={(
        <div className="mx-auto flex w-full max-w-[var(--content-max-md)] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-mono text-[var(--accent-strong)]">{'>'}_</span>
            <div>
              <div className="text-sm font-semibold tracking-wide text-[var(--text-primary)]">Honeydo Agent</div>
              <div className="mt-0.5 text-xs text-[var(--text-muted)]">Chat-first Todo management · confirmation-gated writes</div>
            </div>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-1)] px-3 py-1.5 text-xs text-[var(--text-secondary)] md:flex">
            <ShieldCheck size={13} className="text-[var(--honeydo-honey-text)]" /> Writes require confirmation
          </div>
          <div className="flex items-center gap-2">
            <select value={sessionId} onChange={(event) => setSessionId(event.target.value)} className="h-8 rounded-md border border-[var(--border-default)] bg-[var(--surface-1)] px-2 text-xs text-[var(--text-secondary)] outline-none">
              <option value={DEFAULT_SESSION_ID}>Default session</option>
              {(agentSessionsQuery.data ?? []).filter((session) => session.id !== DEFAULT_SESSION_ID).map((session) => <option key={session.id} value={session.id}>{session.title}</option>)}
            </select>
            <button type="button" onClick={handleNewSession} disabled={createAgentSessionMutation.isPending} className="h-8 rounded-md border border-[var(--border-default)] px-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] disabled:opacity-50">New</button>
          </div>
        </div>
      )}
      statusBar={<AgentStatusBar status={agentStatus} />}
      composer={<AgentComposer value={chatInput} onChange={handleComposerChange} onSubmit={handleSubmit} onRetry={handleSubmit} disabled={isAgentBusy} disabledReason="Honeydo Agent is finishing the current step." isBusy={isAgentBusy} error={composerError} suggestions={AGENT_PROMPT_SUGGESTIONS} onSuggestionSelect={handleSuggestionSelect} />}
    >
      {agentSessionQuery.isLoading && messages.length === 0 && <AgentThinkingBubble label="Loading Honeydo Agent history" />}
      {messages.length === 0 && !agentSessionQuery.isLoading && <AgentWelcome onSelectPrompt={handleSuggestionSelect} />}
      {messages.map((message) => <AgentMessage key={message.id} role={message.role}>{message.content}</AgentMessage>)}
      {sendAgentMessageMutation.isPending && <AgentThinkingBubble label="Honeydo Agent is reading your request" />}
      {understandingPrompt && <div className="flex flex-col items-start gap-1"><AgentUnderstandingCard text={understandingPrompt.text} nextAction={understandingPrompt.nextAction} isPending={sendAgentMessageMutation.isPending} onContinue={handleContinueUnderstanding} onCancel={handleCancelUnderstanding} /></div>}
      {actionPlan && <div className="flex flex-col items-start gap-1"><AgentUnderstandingCard text={actionPlan.understandingText} summary={actionPlan.summary} /></div>}
      {targetSelection && <div className="flex flex-col items-start gap-1"><AgentTargetSelectionCard todos={targetSelection.todos} isSelecting={sendAgentMessageMutation.isPending} onSelect={handleSelectTarget} /></div>}
      {candidates.length > 0 && <div className="flex flex-col items-start gap-1"><TodoCandidateCard candidates={candidates} duplicates={duplicates} isApplying={reviseActionPlanMutation.isPending} candidateDecisions={candidateDecisions} onCandidateChange={handleCandidateChange} onApplyCandidate={handleApplyCandidateToPlan} onSkipCandidate={handleSkipCandidate} onIncludeCandidate={handleIncludeCandidate} /></div>}
      {duplicates.map((duplicate) => (
        <div key={`${duplicate.candidateTitle}-${duplicate.existingTodoId ?? duplicate.existingTitle}`} className="flex flex-col items-start gap-1">
          <DuplicateInlineCard candidateTitle={duplicate.candidateTitle} existingTitle={duplicate.existingTitle} similarity={Math.round(duplicate.similarity * 100)} reason={duplicate.reason} decision={duplicateDecisions[getDuplicateDecisionKey(duplicate)]} isUpdating={reviseActionPlanMutation.isPending} onConfirmDuplicate={() => handleConfirmDuplicate(duplicate)} onCreateNew={() => handleCreateDuplicateAsNew(duplicate)} onEditCandidate={() => handleEditDuplicateCandidate(duplicate)} />
        </div>
      ))}
      {docDraft && <div className="mt-4 flex flex-col items-start gap-1"><DocPreviewCard sourceLabel="Agent" title={docDraft.title} markdown={docDraft.markdown} isSaving={createDocMutation.isPending} error={docDraftError} onTitleChange={(title) => setDocDraft((draft) => draft ? { ...draft, title } : draft)} onMarkdownChange={(markdown) => setDocDraft((draft) => draft ? { ...draft, markdown } : draft)} onSave={handleSaveDocDraft} onCancel={() => { setDocDraft(undefined); setDocDraftError(undefined) }} /></div>}
      {actionPlan && <div className="mt-4 flex flex-col items-start gap-1"><AgentActionCard title="准备执行" riskLabel={actionPlan.riskLevel} actions={actionPlan.actions} status={actionPlan.status} isConfirming={confirmActionPlanMutation.isPending} isCancelling={cancelActionPlanMutation.isPending} requiresSecondConfirmation={requiresSecondConfirmation(actionPlan)} secondConfirmationArmed={secondConfirmationArmed} onConfirm={handleConfirmActionPlan} onCancel={handleCancelActionPlan} /></div>}
      {executionResult && <div className="mt-4 flex flex-col items-start gap-1"><ExecutionResultCard plan={executionResult.plan} skippedDuplicates={executionResult.skippedDuplicates} onViewTodos={() => navigate("/todos")} onViewTodo={handleViewTodo} onViewDoc={handleViewDoc} onSaveToDoc={handleSaveExecutionSummary} isSavingDoc={createDocMutation.isPending} savedDocTitle={savedSummaryDocTitle} saveDocError={summaryDocError} onRetry={handleRetryFromExecutionResult} /></div>}
      <div ref={scrollAnchorRef} />
    </ChatLayout>
  )
}

function AgentWelcome({ onSelectPrompt }: { onSelectPrompt: (prompt: string) => void }) {
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col items-center justify-center py-10 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--honeydo-border-subtle)] bg-[var(--surface-1)] text-[var(--honeydo-honey-text)] shadow-[var(--honeydo-shadow-card)]">
        <ShieldCheck size={22} />
      </div>
      <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">How can Honeydo Agent help?</h1>
      <p className="mt-2 max-w-[560px] text-sm leading-6 text-[var(--text-muted)]">Ask in natural language. Read-only queries answer directly; writes become editable candidates and require confirmation before anything changes.</p>
      <div className="mt-6 grid w-full gap-2 md:grid-cols-3">
        {AGENT_PROMPT_SUGGESTIONS.map((prompt) => (
          <button key={prompt} type="button" onClick={() => onSelectPrompt(prompt)} className="rounded-[var(--honeydo-radius-lg)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-3 text-left text-sm text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]">
            {prompt}
          </button>
        ))}
      </div>
    </div>
  )
}

function AgentStatusBar({ status }: { status: ReturnType<typeof getAgentStatus> }) {
  const Icon = status.busy ? Loader2 : status.safe ? ShieldCheck : status.done ? CheckCircle2 : Circle
  return (
    <div className="flex items-center justify-between gap-3 px-1 text-[11px] text-[var(--text-tertiary)]">
      <div className="flex items-center gap-2">
        <Icon size={12} className={status.busy ? "animate-spin text-[var(--honeydo-honey-text)]" : "text-[var(--text-muted)]"} />
        <span>{status.label}</span>
      </div>
      <span className="hidden md:inline">No database write occurs before explicit confirmation.</span>
    </div>
  )
}

function AgentThinkingBubble({ label }: { label: string }) {
  return (
    <div className="flex items-start gap-3 text-sm text-[var(--text-muted)]">
      <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-1)] text-[var(--honeydo-honey-text)]">
        <Loader2 size={14} className="animate-spin" />
      </div>
      <div className="rounded-[var(--honeydo-radius-xl)] border border-[var(--border-subtle)] bg-[var(--surface-1)] px-4 py-3">{label}...</div>
    </div>
  )
}

function getAgentStatus(isSending: boolean, isRevising: boolean, isConfirming: boolean, planStatus?: AgentActionPlan["status"], isCancelling = false): { label: string; busy: boolean; safe: boolean; done: boolean } {
  if (isSending) return { label: "Understanding request", busy: true, safe: true, done: false }
  if (isRevising) return { label: "Updating ActionPlan", busy: true, safe: true, done: false }
  if (isCancelling) return { label: "Cancelling ActionPlan", busy: true, safe: true, done: false }
  if (isConfirming) return { label: "Executing confirmed plan", busy: true, safe: false, done: false }
  if (planStatus === "pending_confirmation") return { label: "ActionPlan pending confirmation", busy: false, safe: true, done: false }
  if (planStatus === "executed") return { label: "Execution completed", busy: false, safe: false, done: true }
  return { label: "Ready", busy: false, safe: true, done: false }
}

function requiresSecondConfirmation(plan: AgentActionPlan): boolean {
  return plan.actions.some((action) => action.type === "archive_todo" || action.type === "delete_todo" || action.type === "merge_todos" || action.type === "update_doc" || action.payload?.overwrite === true || action.payload?.replace === true)
}

function buildAgentSummaryTitle(plan: AgentActionPlan): string {
  const firstLine = plan.userMessage.trim().split("\n").find(Boolean)
  return firstLine ? `Agent Summary - ${firstLine.slice(0, 48)}` : "Agent Summary"
}

function buildAgentSummaryMarkdown(plan: AgentActionPlan, skippedDuplicates: DuplicateMatch[]): string {
  const executedActions = plan.actions.filter((action) => action.status === "executed")
  const failedActions = plan.actions.filter((action) => action.status === "failed")
  return [
    `# ${buildAgentSummaryTitle(plan)}`,
    "",
    "## 背景",
    "",
    plan.userMessage || "暂无原始输入。",
    "",
    "## Agent 理解",
    "",
    plan.understandingText || plan.summary || "暂无理解摘要。",
    "",
    "## 执行结果",
    "",
    `- 成功：${executedActions.length}`,
    `- 跳过重复：${skippedDuplicates.length}`,
    `- 失败：${failedActions.length}`,
    "",
    "## 成功动作",
    "",
    formatActionList(executedActions, "暂无成功动作。"),
    "",
    "## 重复或已跳过事项",
    "",
    skippedDuplicates.length > 0 ? skippedDuplicates.map((duplicate) => `- ${duplicate.candidateTitle} → 疑似重复：${duplicate.existingTitle}（${Math.round(duplicate.similarity * 100)}%）`).join("\n") : "暂无跳过事项。",
    "",
    "## 失败项",
    "",
    formatActionList(failedActions, "暂无失败项。", true),
    "",
    "## 备注",
    "",
    "所有写入均在用户确认 ActionPlan 后执行。",
  ].join("\n")
}

function formatActionList(actions: AgentPlannedAction[], emptyText: string, includeError = false): string {
  if (actions.length === 0) return emptyText
  return actions.map((action) => {
    const error = includeError && action.error ? ` — ${action.error}` : ""
    return `- ${action.previewText}${error}`
  }).join("\n")
}

function buildRevisionFeedback(draft: RevisionFeedbackDraft, actions: AgentPlannedAction[]): AgentPlanRevisionFeedback {
  return {
    messageType: draft.messageType ?? "correction",
    content: draft.content,
    payload: {
      correctionType: draft.correctionType,
      targetCardId: draft.targetCardId,
      affectedActionIds: actions.map((action) => action.id),
      userIntentText: draft.content,
    },
  }
}

function createMessage(role: AgentChatMessage["role"], content: string): AgentChatMessage {
  return {
    id: `message_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    role,
    content,
    createdAt: new Date().toISOString(),
  }
}
