import { useEffect, useState } from "react"
import { Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layout/PageHeader"
import { ChatLayout } from "@/components/layout/ChatLayout"
import { AgentMessage } from "@/components/product/agent/AgentMessage"
import { AgentComposer } from "@/components/product/agent/AgentComposer"
import { CouncilMessage } from "@/components/product/council/CouncilMessage"
import { CouncilSkillTabs } from "@/components/product/council/CouncilSkillTabs"
import { useCouncilSessionQuery, useSendCouncilMessageMutation } from "@/features/council/hooks"
import { useCreateDocMutation } from "@/features/docs/hooks"
import { mockCouncilSkills } from "@/features/council/mock"
import type { CouncilMessage as CouncilMessageData, CouncilSkill } from "@/features/council/types"

const SESSION_ID = "council_web"

export default function Council() {
  const { data: apiSkills } = useCouncilSessionQuery()
  const skills = apiSkills?.length ? apiSkills : mockCouncilSkills
  const [activeSkillId, setActiveSkillId] = useState(skills[0]?.id ?? "jobs")
  const [chatInput, setChatInput] = useState("")
  const [composerError, setComposerError] = useState<string | undefined>()
  const [messages, setMessages] = useState<CouncilMessageData[]>([])
  const sendCouncilMessageMutation = useSendCouncilMessageMutation()
  const createDocMutation = useCreateDocMutation()
  const activeSkill = skills.find((skill) => skill.id === activeSkillId) ?? skills[0]

  useEffect(() => {
    if (skills.length > 0 && !skills.some((skill) => skill.id === activeSkillId)) {
      setActiveSkillId(skills[0].id)
    }
  }, [activeSkillId, skills])

  useEffect(() => {
    setComposerError(undefined)
  }, [activeSkillId])

  function handleSubmit() {
    const message = chatInput.trim()
    if (!message || !activeSkill || sendCouncilMessageMutation.isPending) return
    setComposerError(undefined)
    setChatInput("")
    const userMessage = createCouncilMessage("user", message, activeSkill.id)
    setMessages((current) => [...current, userMessage])
    sendCouncilMessageMutation.mutate(
      { sessionId: SESSION_ID, skillId: activeSkill.id, message },
      {
        onSuccess: (response) => setMessages((current) => [...current, response]),
        onError: (error) => {
          const content = error instanceof Error ? error.message : "Council request failed."
          setMessages((current) => current.filter((item) => item.id !== userMessage.id))
          setChatInput(message)
          setComposerError(content)
        },
      },
    )
  }

  function handleComposerChange(nextValue: string) {
    setChatInput(nextValue)
    if (composerError) setComposerError(undefined)
  }

  function handleSummarizeToDoc() {
    if (!activeSkill || messages.length === 0 || createDocMutation.isPending) return
    const title = buildDecisionNoteTitle(messages, activeSkill)
    createDocMutation.mutate(
      {
        title,
        content: buildDecisionNoteMarkdown(title, activeSkill, messages),
        sourceType: "decision_council",
        sourceSessionId: SESSION_ID,
      },
      {
        onSuccess: (doc) => {
          setMessages((current) => [...current, createCouncilMessage("system", `Decision Note saved to Docs: ${doc.title}`, activeSkill.id)])
        },
        onError: (error) => {
          const content = error instanceof Error ? error.message : "Decision Note save failed."
          setMessages((current) => [...current, createCouncilMessage("system", content, activeSkill.id)])
        },
      },
    )
  }

  return (
    <ChatLayout
      header={(
        <div className="mx-auto w-full max-w-[var(--content-max-md)] space-y-6">
          <PageHeader
            title="Decision Council"
            description="These models provide structured perspectives for decision making. They act as analytical lenses rather than personas."
            actions={<Button variant="secondary" size="sm" disabled={messages.length === 0 || createDocMutation.isPending} onClick={handleSummarizeToDoc}><Download size={14} /> {createDocMutation.isPending ? "Saving" : "Summarize to Doc"}</Button>}
          />
          <CouncilSkillTabs skills={skills} activeSkillId={activeSkillId} onChange={setActiveSkillId} />
        </div>
      )}
      composer={<AgentComposer value={chatInput} onChange={handleComposerChange} placeholder={activeSkill ? `向 ${activeSkill.shortName} 提问，描述你的决策背景或问题...` : "选择一个 Council Skill 后继续提问..."} ariaLabel="Message Council Skill" showAttach={false} disabled={!activeSkill || sendCouncilMessageMutation.isPending} disabledReason={activeSkill ? "Council Skill is preparing the current response." : "Select a Council Skill to continue."} isBusy={sendCouncilMessageMutation.isPending} busyLabel="Council Skill is analyzing..." error={composerError} onSubmit={handleSubmit} />}
    >
      <AgentMessage role="agent">Hello, I act as an analytical lens focusing on <strong className="font-medium text-[var(--text-primary)]">{activeSkill?.description}</strong>.<p className="mt-2 text-[13px] text-[var(--text-tertiary)]">Please share your product or business challenge.</p></AgentMessage>
      {activeSkill?.disclaimer && <AgentMessage role="system">{activeSkill.disclaimer}</AgentMessage>}
      {messages.map((message) => <div key={message.id}><CouncilMessage message={message} skill={skills.find((skill) => skill.id === message.skillId) ?? activeSkill} /></div>)}
    </ChatLayout>
  )
}

function createCouncilMessage(role: CouncilMessageData["role"], content: string, skillId?: string): CouncilMessageData {
  return {
    id: `council_message_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    role,
    content,
    skillId,
    createdAt: new Date().toISOString(),
  }
}

function buildDecisionNoteTitle(messages: CouncilMessageData[], skill: CouncilSkill): string {
  const firstQuestion = messages.find((message) => message.role === "user")?.content?.trim()
  return firstQuestion ? `Decision Note - ${firstQuestion.slice(0, 48)}` : `Decision Note - ${skill.shortName}`
}

function buildDecisionNoteMarkdown(title: string, skill: CouncilSkill, messages: CouncilMessageData[]): string {
  const firstQuestion = messages.find((message) => message.role === "user")?.content ?? "待补充决策问题。"
  const transcript = messages
    .filter((message) => message.role !== "system")
    .map((message) => {
      const label = message.role === "user" ? "User" : skill.shortName
      const content = message.content ?? message.answer ?? ""
      return `### ${label}\n\n${content}`
    })
    .join("\n\n")

  return `# ${title}\n\n## 决策问题\n\n${firstQuestion}\n\n## Skill\n\n${skill.name}\n\n> ${skill.disclaimer ?? "Council Skills are AI decision aids, not real people."}\n\n## 对话摘要\n\n${transcript || "暂无对话内容。"}\n\n## 后续建议\n\n- [ ] 基于上述判断明确下一步行动。\n`
}
