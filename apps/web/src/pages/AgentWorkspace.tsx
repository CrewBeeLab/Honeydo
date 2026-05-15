import { useState } from "react"
import { AgentMessage } from "@/components/product/agent/AgentMessage"
import { AgentUnderstandingCard } from "@/components/product/agent/AgentUnderstandingCard"
import { AgentActionCard } from "@/components/product/agent/AgentActionCard"
import { AgentComposer } from "@/components/product/agent/AgentComposer"
import { DuplicateInlineCard } from "@/components/product/agent/DuplicateInlineCard"
import { TodoCandidateCard } from "@/components/product/agent/TodoCandidateCard"
import { ChatLayout } from "@/components/layout/ChatLayout"
import { useConfirmAgentActionPlanMutation, useSendAgentMessageMutation } from "@/features/agent/hooks"
import type { AgentActionPlan, AgentChatMessage, DuplicateMatch, ExtractionCandidate } from "@/features/agent/types"

const SESSION_ID = "session_web"

export default function AgentWorkspace({ compact = false }: { compact?: boolean }) {
  const [chatInput, setChatInput] = useState("")
  const [messages, setMessages] = useState<AgentChatMessage[]>([])
  const [actionPlan, setActionPlan] = useState<AgentActionPlan | undefined>()
  const [candidates, setCandidates] = useState<ExtractionCandidate[]>([])
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([])
  const sendAgentMessageMutation = useSendAgentMessageMutation()
  const confirmActionPlanMutation = useConfirmAgentActionPlanMutation()

  function handleSubmit() {
    const message = chatInput.trim()
    if (!message || sendAgentMessageMutation.isPending) return
    setChatInput("")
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
        setCandidates([])
        setDuplicates([])
        setMessages((current) => [...current, createMessage("agent", confirmedPlan.status === "executed" ? "已执行计划，Todo 列表已更新。" : "计划执行完成，但存在失败项，请查看结果。")])
      },
    })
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
      {candidates.length > 0 && <div className="flex flex-col items-start gap-1"><TodoCandidateCard candidates={candidates} duplicates={duplicates} /></div>}
      {duplicates.map((duplicate) => (
        <div key={`${duplicate.candidateTitle}-${duplicate.existingTodoId ?? duplicate.existingTitle}`} className="flex flex-col items-start gap-1">
          <DuplicateInlineCard candidateTitle={duplicate.candidateTitle} existingTitle={duplicate.existingTitle} similarity={Math.round(duplicate.similarity * 100)} reason={duplicate.reason} />
        </div>
      ))}
      {actionPlan && <div className="mt-4 flex flex-col items-start gap-1"><AgentActionCard title="准备执行" riskLabel={actionPlan.riskLevel} actions={actionPlan.actions} status={actionPlan.status} isConfirming={confirmActionPlanMutation.isPending} onConfirm={handleConfirmActionPlan} /></div>}
    </ChatLayout>
  )
}

function createMessage(role: AgentChatMessage["role"], content: string): AgentChatMessage {
  return {
    id: `message_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    role,
    content,
    createdAt: new Date().toISOString(),
  }
}
