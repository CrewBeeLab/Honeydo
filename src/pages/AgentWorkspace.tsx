import { useState } from "react"
import { AgentMessage } from "@/components/product/agent/AgentMessage"
import { AgentUnderstandingCard } from "@/components/product/agent/AgentUnderstandingCard"
import { AgentActionCard } from "@/components/product/agent/AgentActionCard"
import { AgentComposer } from "@/components/product/agent/AgentComposer"
import { ChatLayout } from "@/components/layout/ChatLayout"
import { useAgentSessionQuery } from "@/features/agent/hooks"

export default function AgentWorkspace({ compact = false }: { compact?: boolean }) {
  const [chatInput, setChatInput] = useState("")
  const { data: actionPlan } = useAgentSessionQuery()

  return (
    <ChatLayout
      compact={compact}
      header={(
        <div className="mx-auto flex w-full max-w-[var(--content-max-sm)] items-center gap-2">
          <span className="font-mono text-[var(--accent-strong)]">{'>'}_</span>
          <span className="text-sm font-semibold tracking-wide text-[var(--text-primary)]">Workspace</span>
        </div>
      )}
      composer={<AgentComposer value={chatInput} onChange={setChatInput} />}
    >
      <AgentMessage role="user" timestamp="12:44 PM">帮我把这段会议记录整理成待办。并检查有没有重复。</AgentMessage>
      <div className="flex flex-col items-start gap-1"><AgentUnderstandingCard /></div>
      {actionPlan && <div className="mt-4 flex flex-col items-start gap-1"><AgentActionCard title="准备执行" riskLabel="低" actions={[actionPlan.actions[0]]} /></div>}
    </ChatLayout>
  )
}
