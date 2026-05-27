import { useEffect, useState } from "react"
import { Download, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layout/PageHeader"
import { ChatLayout } from "@/components/layout/ChatLayout"
import { AgentMessage } from "@/components/product/agent/AgentMessage"
import { AgentComposer } from "@/components/product/agent/AgentComposer"
import { DocPreviewCard } from "@/components/product/docs/DocPreviewCard"
import { CouncilMessage } from "@/components/product/council/CouncilMessage"
import { CouncilSkillTabs } from "@/components/product/council/CouncilSkillTabs"
import { useCouncilHistoryQuery, useCouncilSessionQuery, useCouncilSessionsQuery, useCreateCouncilSessionMutation, useSendCouncilMessageMutation } from "@/features/council/hooks"
import { useCreateDocMutation, useDraftDocFromChatMutation } from "@/features/docs/hooks"
import type { CouncilMessage as CouncilMessageData, CouncilSkill } from "@/features/council/types"

const DEFAULT_COUNCIL_SESSION_ID = "council_web"

export default function Council() {
  const { data: apiSkills } = useCouncilSessionQuery()
  const skills = apiSkills ?? []
  const [sessionId, setSessionId] = useState(DEFAULT_COUNCIL_SESSION_ID)
  const [activeSkillId, setActiveSkillId] = useState<string | undefined>()
  const [chatInput, setChatInput] = useState("")
  const [composerError, setComposerError] = useState<string | undefined>()
  const [docDraft, setDocDraft] = useState<{ title: string; markdown: string } | undefined>()
  const [docDraftError, setDocDraftError] = useState<string | undefined>()
  const [messages, setMessages] = useState<CouncilMessageData[]>([])
  const councilSessionsQuery = useCouncilSessionsQuery()
  const councilHistoryQuery = useCouncilHistoryQuery(sessionId)
  const sendCouncilMessageMutation = useSendCouncilMessageMutation()
  const createCouncilSessionMutation = useCreateCouncilSessionMutation()
  const draftDocMutation = useDraftDocFromChatMutation()
  const createDocMutation = useCreateDocMutation()
  const activeSkill = skills.find((skill) => skill.id === activeSkillId) ?? skills[0]

  useEffect(() => {
    if (skills.length > 0 && !skills.some((skill) => skill.id === activeSkillId)) {
      setActiveSkillId(skills[0].id)
    }
    if (skills.length === 0 && activeSkillId) {
      setActiveSkillId(undefined)
    }
  }, [activeSkillId, skills])

  useEffect(() => {
    setComposerError(undefined)
    setDocDraft(undefined)
    setDocDraftError(undefined)
  }, [activeSkillId])

  useEffect(() => {
    setMessages([])
    setComposerError(undefined)
    setDocDraft(undefined)
    setDocDraftError(undefined)
  }, [sessionId])

  useEffect(() => {
    if (councilHistoryQuery.data?.messages) {
      setMessages(councilHistoryQuery.data.messages)
      if (councilHistoryQuery.data.activeSkillId && !activeSkillId) setActiveSkillId(councilHistoryQuery.data.activeSkillId)
    }
  }, [activeSkillId, councilHistoryQuery.data?.id])

  function handleNewSession() {
    if (createCouncilSessionMutation.isPending) return
    createCouncilSessionMutation.mutate(undefined, {
      onSuccess: (session) => setSessionId(session.id),
    })
  }

  function handleSubmit() {
    const message = chatInput.trim()
    if (!message || !activeSkill || sendCouncilMessageMutation.isPending) return
    setComposerError(undefined)
    setDocDraftError(undefined)
    setChatInput("")
    const userMessage = createCouncilMessage("user", message, activeSkill.id)
    setMessages((current) => [...current, userMessage])
    sendCouncilMessageMutation.mutate(
      { sessionId, skillId: activeSkill.id, message },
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
    if (!activeSkill || messages.length === 0 || draftDocMutation.isPending || createDocMutation.isPending) return
    const title = buildDecisionNoteTitle(messages, activeSkill)
    const content = buildDecisionNoteMarkdown(title, activeSkill, messages)
    setDocDraftError(undefined)
    draftDocMutation.mutate(
      { title, content, sourceType: "decision_council" },
      {
        onSuccess: (draft) => setDocDraft({ title: draft.title, markdown: draft.content }),
        onError: (error) => setDocDraftError(error instanceof Error ? error.message : "Decision Note draft failed."),
      },
    )
  }

  function handleSaveDocDraft() {
    if (!activeSkill || !docDraft || createDocMutation.isPending || !docDraft.title.trim()) return
    setDocDraftError(undefined)
    createDocMutation.mutate(
      {
        title: docDraft.title.trim(),
        content: docDraft.markdown,
        sourceType: "decision_council",
          sourceSessionId: sessionId,
      },
      {
        onSuccess: (doc) => {
          setDocDraft(undefined)
          setMessages((current) => [...current, createCouncilMessage("system", `Decision Note saved to Docs: ${doc.title}`, activeSkill.id)])
        },
        onError: (error) => {
          setDocDraftError(error instanceof Error ? error.message : "Decision Note save failed.")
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
            actions={(
              <div className="flex flex-wrap items-center gap-2">
                <select value={sessionId} onChange={(event) => setSessionId(event.target.value)} className="h-8 rounded-md border border-[var(--border-default)] bg-[var(--surface-1)] px-2 text-xs text-[var(--text-secondary)] outline-none">
                  <option value={DEFAULT_COUNCIL_SESSION_ID}>Default session</option>
                  {(councilSessionsQuery.data ?? []).filter((session) => session.id !== DEFAULT_COUNCIL_SESSION_ID).map((session) => <option key={session.id} value={session.id}>{session.title}</option>)}
                </select>
                <Button variant="ghost" size="sm" disabled={createCouncilSessionMutation.isPending} onClick={handleNewSession}>New</Button>
                <Button variant="secondary" size="sm" disabled={messages.length === 0 || draftDocMutation.isPending || createDocMutation.isPending} onClick={handleSummarizeToDoc}><Download size={14} /> {draftDocMutation.isPending ? "Drafting" : "Summarize to Doc"}</Button>
              </div>
            )}
          />
          <CouncilSkillTabs skills={skills} activeSkillId={activeSkillId} onChange={setActiveSkillId} />
        </div>
      )}
      composer={<AgentComposer value={chatInput} onChange={handleComposerChange} placeholder={activeSkill ? `向 ${activeSkill.shortName} 提问，描述你的决策背景或问题...` : "选择一个 Council Skill 后继续提问..."} ariaLabel="Message Council Skill" showAttach={false} disabled={!activeSkill || sendCouncilMessageMutation.isPending} disabledReason={activeSkill ? "Council Skill is preparing the current response." : "Select a Council Skill to continue."} isBusy={sendCouncilMessageMutation.isPending} busyLabel="Council Skill is analyzing..." error={composerError} onSubmit={handleSubmit} onRetry={handleSubmit} />}
    >
      {councilHistoryQuery.isLoading && messages.length === 0 && <AgentMessage role="system"><span className="inline-flex items-center gap-2"><Loader2 size={13} className="animate-spin" /> Loading Council history...</span></AgentMessage>}
      {activeSkill && messages.length === 0 ? <AgentMessage role="agent">Hello, I act as an analytical lens focusing on <strong className="font-medium text-[var(--text-primary)]">{activeSkill.description}</strong>.<p className="mt-2 text-[13px] text-[var(--text-tertiary)]">Please share your product or business challenge.</p></AgentMessage> : null}
      {!activeSkill && <AgentMessage role="system">No Council Skill is enabled. Add or enable a custom Skill in Settings to start a Council conversation.</AgentMessage>}
      {activeSkill?.disclaimer && <AgentMessage role="system">{activeSkill.disclaimer}</AgentMessage>}
      {messages.map((message) => <div key={message.id}><CouncilMessage message={message} skill={skills.find((skill) => skill.id === message.skillId) ?? activeSkill} /></div>)}
      {docDraft && (
        <DocPreviewCard
          sourceLabel="Decision Council"
          title={docDraft.title}
          markdown={docDraft.markdown}
          isSaving={createDocMutation.isPending}
          error={docDraftError}
          onTitleChange={(title) => setDocDraft((draft) => draft ? { ...draft, title } : draft)}
          onMarkdownChange={(markdown) => setDocDraft((draft) => draft ? { ...draft, markdown } : draft)}
          onSave={handleSaveDocDraft}
          onCancel={() => {
            setDocDraft(undefined)
            setDocDraftError(undefined)
          }}
        />
      )}
      {!docDraft && docDraftError && <AgentMessage role="system">{docDraftError}</AgentMessage>}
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
