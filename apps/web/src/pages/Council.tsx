import { useEffect, useState } from "react"
import { Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layout/PageHeader"
import { ChatLayout } from "@/components/layout/ChatLayout"
import { AgentMessage } from "@/components/product/agent/AgentMessage"
import { AgentComposer } from "@/components/product/agent/AgentComposer"
import { CouncilMessage } from "@/components/product/council/CouncilMessage"
import { CouncilSkillTabs } from "@/components/product/council/CouncilSkillTabs"
import { useCouncilSessionQuery } from "@/features/council/hooks"
import { mockCouncilMessages, mockCouncilSkills } from "@/features/council/mock"

export default function Council() {
  const { data: skills = mockCouncilSkills } = useCouncilSessionQuery()
  const [activeSkillId, setActiveSkillId] = useState(skills[0]?.id ?? "jobs")
  const [chatInput, setChatInput] = useState("")
  const activeSkill = skills.find((skill) => skill.id === activeSkillId) ?? skills[0]

  useEffect(() => {
    if (skills.length > 0 && !skills.some((skill) => skill.id === activeSkillId)) {
      setActiveSkillId(skills[0].id)
    }
  }, [activeSkillId, skills])

  return (
    <ChatLayout
      header={(
        <div className="mx-auto w-full max-w-[var(--content-max-md)] space-y-6">
          <PageHeader
            title="Decision Council"
            description="These models provide structured perspectives for decision making. They act as analytical lenses rather than personas."
            actions={<Button variant="secondary" size="sm"><Download size={14} /> Summarize to Doc</Button>}
          />
          <CouncilSkillTabs skills={skills} activeSkillId={activeSkillId} onChange={setActiveSkillId} />
        </div>
      )}
      composer={<AgentComposer value={chatInput} onChange={setChatInput} placeholder="描述你面临的问题..." showAttach={false} />}
    >
      <AgentMessage role="agent">Hello, I act as an analytical lens focusing on <strong className="font-medium text-[var(--text-primary)]">{activeSkill?.description}</strong>.<p className="mt-2 text-[13px] text-[var(--text-tertiary)]">Please share your product or business challenge.</p></AgentMessage>
      {activeSkill?.disclaimer && <AgentMessage role="system">{activeSkill.disclaimer}</AgentMessage>}
      {mockCouncilMessages.map((message) => <div key={message.id}><CouncilMessage message={message} skill={activeSkill} /></div>)}
    </ChatLayout>
  )
}
