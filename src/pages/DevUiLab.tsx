import { useState } from "react"
import type { Key, ReactNode } from "react"
import { FileText, MessageSquare } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Surface } from "@/components/ui/surface"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import { Tabs } from "@/components/ui/tabs"
import { Checkbox } from "@/components/ui/checkbox"
import { TodoCard } from "@/components/product/todo/TodoCard"
import { AgentMessage } from "@/components/product/agent/AgentMessage"
import { AgentUnderstandingCard } from "@/components/product/agent/AgentUnderstandingCard"
import { AgentActionCard } from "@/components/product/agent/AgentActionCard"
import { DuplicateInlineCard } from "@/components/product/agent/DuplicateInlineCard"
import { CouncilSkillTabs } from "@/components/product/council/CouncilSkillTabs"
import { CouncilMessage } from "@/components/product/council/CouncilMessage"
import { DocCard } from "@/components/product/docs/DocCard"
import { MarkdownPreview } from "@/components/product/docs/MarkdownPreview"
import { mockTodos } from "@/features/todos/mock"
import { mockActionPlan } from "@/features/agent/mock"
import { mockCouncilMessages, mockCouncilSkills } from "@/features/council/mock"
import { mockDocs } from "@/features/docs/mock"

type ThemeName = "light" | "dark"

const tokenGroups = [
  { title: "bg", tokens: ["bg-app", "bg-sidebar", "bg-topbar", "bg-workbench"] },
  { title: "surface", tokens: ["surface-0", "surface-1", "surface-2", "surface-3", "surface-raised", "surface-selected", "surface-hover"] },
  { title: "border", tokens: ["border-hairline", "border-subtle", "border-default", "border-strong"] },
  { title: "text", tokens: ["text-primary", "text-secondary", "text-tertiary", "text-muted", "text-inverse"], text: true },
  { title: "accent", tokens: ["accent", "accent-hover", "accent-strong", "accent-soft", "accent-border", "accent-glow"] },
  { title: "cream", tokens: ["cream", "cream-soft", "cream-border"] },
  { title: "states", tokens: ["success", "warning", "danger", "info", "success-soft", "warning-soft", "danger-soft", "info-soft"] },
]

export default function DevUiLab() {
  const [tab, setTab] = useState<"priority" | "type">("priority")
  const [skillId, setSkillId] = useState(mockCouncilSkills[0].id)

  return (
    <div className="mx-auto max-w-[1400px] space-y-10 p-10 text-[var(--text-primary)]">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">PlanBee UI Lab</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">Theme acceptance surface for semantic tokens, primitives, product components, and light/dark regressions.</p>
      </header>

      <LabSection title="Theme Comparison">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <ThemeColumn theme="light" title="PlanBee Porcelain Light">
            <ComponentGallery tab={tab} setTab={setTab} skillId={skillId} setSkillId={setSkillId} />
          </ThemeColumn>
          <ThemeColumn theme="dark" title="PlanBee Dark">
            <ComponentGallery tab={tab} setTab={setTab} skillId={skillId} setSkillId={setSkillId} />
          </ThemeColumn>
        </div>
      </LabSection>

      <LabSection title="Token Swatches">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <ThemeColumn theme="light" title="Light tokens">
            <TokenMatrix />
          </ThemeColumn>
          <ThemeColumn theme="dark" title="Dark tokens">
            <TokenMatrix />
          </ThemeColumn>
        </div>
      </LabSection>
    </div>
  )
}

function ThemeColumn({ theme, title, children }: { theme: ThemeName; title: string; children: ReactNode }) {
  return (
    <div data-theme={theme} className="rounded-[var(--radius-page)] border border-[var(--border-subtle)] bg-[var(--bg-workbench)] p-5 text-[var(--text-primary)] shadow-[var(--shadow-card)]">
      <div className="mb-5 flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">data-theme=&quot;{theme}&quot;</div>
          <h2 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">{title}</h2>
        </div>
        <Badge variant={theme === "light" ? "cream" : "accent"}>{theme}</Badge>
      </div>
      {children}
    </div>
  )
}

function ComponentGallery({ tab, setTab, skillId, setSkillId }: { tab: "priority" | "type"; setTab: (value: "priority" | "type") => void; skillId: string; setSkillId: (value: string) => void }) {
  return (
    <div className="space-y-6">
      <PreviewBlock title="Buttons / Badges">
        <div className="flex flex-wrap gap-2">
          <Button>Primary</Button>
          <Button variant="quiet">Quiet</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge>Neutral</Badge>
          <Badge variant="accent">Accent</Badge>
          <Badge variant="cream">Cream</Badge>
          <Badge variant="success">Success</Badge>
          <Badge variant="warning">Warning</Badge>
          <Badge variant="danger">Danger</Badge>
          <Badge variant="info">Info</Badge>
        </div>
      </PreviewBlock>

      <PreviewBlock title="Cards / Inputs / Nav item">
        <div className="grid grid-cols-2 gap-3">
          <Surface className="p-4">Default card</Surface>
          <Surface variant="subtle" className="p-4">Subtle card</Surface>
          <Surface variant="raised" className="p-4">Raised card</Surface>
          <Surface variant="attention" className="p-4">Attention card</Surface>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Input placeholder="Search tasks, ideas, or commands..." />
          <Tabs value={tab} onValueChange={setTab} items={[{ value: "priority", label: "Priority" }, { value: "type", label: "Type" }]} />
          <Textarea placeholder="Type a command to manage todos..." />
          <div className="flex items-center gap-3"><Checkbox defaultChecked /><span className="text-sm text-[var(--text-secondary)]">Checkbox</span></div>
        </div>
        <SidebarNavPreview />
      </PreviewBlock>

      <PreviewBlock title="Product components">
        <TodoCard todo={mockTodos[0]} />
        <AgentMessage role="user" timestamp="12:44 PM">帮我把这段会议记录整理成待办。</AgentMessage>
        <AgentUnderstandingCard />
        <DuplicateInlineCard similarity={92} candidateTitle="整理客户会议纪要并发给张总" existingTitle="整理上周客户会议纪要" reason="原因：标题、对象、交付物高度相似。" />
        <AgentActionCard title="准备执行" riskLabel="低" actions={mockActionPlan.actions} />
        <CouncilSkillTabs skills={mockCouncilSkills} activeSkillId={skillId} onChange={setSkillId} />
        <CouncilMessage message={mockCouncilMessages[1]} skill={mockCouncilSkills[0]} />
        <DocCard doc={mockDocs[0]} selected />
        <MarkdownPreview>
          <h1>PlanBee 前端简化设计决策</h1>
          <h2>关键判断</h2>
          <p>用户第一眼应该看到内容，第二眼才感受到品牌。长文阅读保持克制、柔和和稳定。</p>
          <blockquote>蜂蜜金只作为低频信号，奶油白只作为局部温和信息层。</blockquote>
        </MarkdownPreview>
      </PreviewBlock>
    </div>
  )
}

function SidebarNavPreview() {
  return (
    <div className="rounded-[var(--radius-panel)] border border-[var(--border-subtle)] [background:var(--panel-sidebar)] p-3">
      <div className="mb-2 text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">Sidebar nav item</div>
      <div className="relative flex h-10 items-center gap-3 rounded-[var(--radius-control)] bg-[var(--nav-active-bg)] px-3.5 text-sm font-medium text-[var(--text-primary)]">
        <div className="absolute left-0 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-r-md bg-[var(--accent)]" />
        <MessageSquare size={18} className="text-[var(--accent)]" />
        <span className="flex-1">Agent</span>
        <Badge variant="accent">Active</Badge>
      </div>
      <div className="mt-1 flex h-10 items-center gap-3 rounded-[var(--radius-control)] px-3.5 text-sm text-[var(--text-secondary)]">
        <FileText size={18} className="text-[var(--text-tertiary)]" />
        <span>Docs</span>
      </div>
    </div>
  )
}

function TokenMatrix() {
  return (
    <div className="space-y-5">
      {tokenGroups.map((group) => (
        <div key={group.title}>
          <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">{group.title}</div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            {group.tokens.map((token) => <TokenSwatch key={token} token={token} text={group.text} />)}
          </div>
        </div>
      ))}
    </div>
  )
}

function LabSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function PreviewBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="space-y-4 p-4">
      <div className="flex items-center gap-3">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
        <Separator className="flex-1" />
      </div>
      {children}
    </Card>
  )
}

function TokenSwatch({ token, text = false }: { key?: Key; token: string; text?: boolean }) {
  return (
    <div className="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-3">
      <div className="mb-2 h-10 rounded-[var(--radius-control)] border border-[var(--border-hairline)]" style={{ background: text ? "var(--surface-2)" : `var(--${token})`, color: text ? `var(--${token})` : undefined }}>
        {text && <span className="flex h-full items-center justify-center text-xs">Aa</span>}
      </div>
      <div className="font-mono text-[10px] text-[var(--text-muted)]">--{token}</div>
    </div>
  )
}
