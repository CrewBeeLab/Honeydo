import type { MarkdownDocument } from "./types"

export const mockDocs: MarkdownDocument[] = [
  {
    id: "1",
    title: "PlanBee 前端简化设计决策",
    date: "2026-05-12",
    source: "Decision Council",
    sourceType: "decision_council",
    todosCount: 2,
    tags: ["Design", "Framework"],
    updatedAt: "2026-05-12T00:00:00.000Z",
    markdown: `# PlanBee 前端简化设计决策

## 决策问题

是否在 V0.6 中只围绕 Todos / Agent / Council / Docs 收敛？

## 背景

当前界面已经具备较完整的 Agent Workflow 能力，但对第一版产品来说信息结构仍需要保持轻量。

## 关键判断

- **极简原则**：用户目前最核心需求是“记录和管理可执行待办”。
- **决策结论**：首页直接显示 Todos Workbench，执行与判断分别交给 Agent 和 Council。

## 建议关联待办

- [x] 更新 Sidebar 导航菜单
- [ ] 清理非核心主入口文案
- [ ] 重新梳理 AppShell 路由兜底逻辑
`,
  },
  { id: "2", title: "客户会议纪要 0510", date: "2026-05-10", source: "Agent Summary", sourceType: "agent_chat", todosCount: 5, tags: ["Meeting"], updatedAt: "2026-05-10T00:00:00.000Z", markdown: "# 客户会议纪要 0510\n\n会议后续行动项需要进入 Todos。" },
  { id: "3", title: "产品后续 Roadmap 灵感", date: "2026-05-09", source: "Manual", sourceType: "manual", todosCount: 0, tags: ["Idea"], updatedAt: "2026-05-09T00:00:00.000Z", markdown: "# 产品后续 Roadmap 灵感\n\n保持入口收敛，逐步增强 Agent 执行能力。" },
]
