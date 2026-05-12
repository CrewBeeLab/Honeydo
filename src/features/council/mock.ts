import type { CouncilMessage, CouncilSkill } from "./types"

export const mockCouncilSkills: CouncilSkill[] = [
  {
    id: "jobs",
    name: "产品直觉视角",
    shortName: "Product Lens",
    description: "产品定位、用户体验、取舍、极简设计",
    style: "直接、审美导向、强调端到端体验",
    avatar: "🎯",
  },
  {
    id: "munger",
    name: "多元思维模型",
    shortName: "Mental Models",
    description: "长期决策、风险判断、避免错误",
    style: "理性、反向思考、概率和激励机制",
    avatar: "🧠",
  },
  {
    id: "bezos",
    name: "长期主义视角",
    shortName: "Long-term Lens",
    description: "长期战略、用户价值、可规模化系统",
    style: "高标准、飞轮效应",
    avatar: "🔭",
  },
]

export const mockCouncilMessages: CouncilMessage[] = [
  {
    id: "council_user_1",
    role: "user",
    content: "PlanBee 是否应该只保留核心主入口？",
    createdAt: "2026-05-12T14:02:00+08:00",
  },
  {
    id: "council_answer_1",
    role: "council",
    skillId: "jobs",
    answer: "不应该保留。",
    reason: ["第一版产品核心应该是“收敛”。用户需要专注在 Todo 上，复杂总结层会增加心智负担。", "你已经能在 Todos 界面看到优先级，仪表盘不能提供更多执行增量。"],
    nextStep: "直接让首页为 Todos 列表，强化 Agent 和 Todos 的同屏操作体验。",
    createdAt: "2026-05-12T14:04:00+08:00",
  },
]
