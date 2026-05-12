import { Download, Edit3, Eye, Link as LinkIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { Tabs } from "@/components/ui/tabs"
import { MarkdownPreview } from "./MarkdownPreview"
import type { MarkdownDocument } from "@/features/docs/types"

interface DocEditorToolbarProps {
  doc: MarkdownDocument;
  previewMode: boolean;
  onPreviewModeChange: (value: boolean) => void;
}

export function DocEditorToolbar({ doc, previewMode, onPreviewModeChange }: DocEditorToolbarProps) {
  return (
    <div className="flex h-full items-center justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <input value={doc.title} readOnly className="w-[300px] truncate border-none bg-transparent text-[15px] font-semibold tracking-tight text-[var(--text-primary)] focus:outline-none" />
        <span className="flex h-6 items-center rounded-md border border-[var(--border-default)] bg-[var(--surface-2)] px-2 py-1 text-[11px] text-[var(--text-muted)]">Source: {doc.source}</span>
      </div>
      <div className="flex items-center gap-2">
        <Tabs
          value={previewMode ? "preview" : "edit"}
          onValueChange={(value) => onPreviewModeChange(value === "preview")}
          items={[{ value: "edit", label: "Edit", icon: <Edit3 size={12} /> }, { value: "preview", label: "Preview", icon: <Eye size={12} /> }]}
        />
        <Separator className="h-4 w-px" />
        <Button variant="ghost" size="icon" className="h-7 w-7" title="Link to Todo"><LinkIcon size={12} /></Button>
        <Button variant="ghost" size="icon" className="h-7 w-7" title="Export Markdown"><Download size={12} /></Button>
      </div>
    </div>
  )
}

interface DocEditorProps {
  doc: MarkdownDocument;
  previewMode: boolean;
}

export function DocEditor({ doc, previewMode }: DocEditorProps) {
  if (!previewMode) {
    return <textarea value={doc.markdown} readOnly className="h-[500px] w-full resize-none rounded-[var(--radius-page)] border border-[var(--border-subtle)] bg-[var(--document-reader-bg)] p-8 font-mono text-sm leading-relaxed text-[var(--text-secondary)] shadow-[var(--shadow-card)] focus:outline-none" />
  }

  return (
    <div className="mx-auto max-w-[var(--content-max-md)]">
      <MarkdownPreview>
        <h1>{doc.title}</h1>
        <h2>决策问题</h2>
        <p>是否在 V0.6 中只围绕 Todos / Agent / Council / Docs 收敛？</p>
        <h2>背景</h2>
        <p>当前界面已经具备较完整的 Agent Workflow 能力，但对第一版产品来说信息结构仍需要保持轻量。</p>
        <h2>关键判断</h2>
        <blockquote>结论摘要：首页直接收敛到 Todos Workbench，把执行入口交给 Agent，而不是继续增加复杂后台入口。</blockquote>
        <ul>
          <li><strong>极简原则</strong>：用户目前最核心需求是“记录和管理可执行待办”。</li>
          <li><strong>决策结论</strong>：首页直接显示 Todos Workbench，执行与判断分别交给 Agent 和 Council。</li>
        </ul>
        <h2>建议关联待办</h2>
        <ul className="list-none space-y-3 pl-0">
          <li className="flex items-center gap-3"><Checkbox checked readOnly /><span className="text-sm text-[var(--text-muted)] line-through">更新 Sidebar 导航菜单</span></li>
          <li className="flex items-center gap-3"><Checkbox readOnly /><span className="text-sm text-[var(--text-primary)]">清理非核心主入口文案</span></li>
          <li className="flex items-center gap-3"><Checkbox readOnly /><span className="text-sm text-[var(--text-primary)]">重新梳理 AppShell 路由兜底逻辑</span></li>
        </ul>
      </MarkdownPreview>
    </div>
  )
}
