# PlanBee 框架视图与实现深潜文档

生成日期：2026-05-16
范围：当前仓库 `E:\1-CrewBeeLab\PlanBee`
读者：人类开发者
文档类型：框架视图与实现深潜文档
证据原则：只写源码、配置、测试与仓库内文档可证实事实；外部资料不作为实现证据。
当前实现状态关键词：`monorepo` / `React Web` / `Fastify API` / `in-memory product store` / `Agent ActionPlan 门禁` / `BeeLoop scaffold` / `Worker scaffold`。

---

## 1. 系统定位与实现边界

### 1.1 结论

1. **PlanBee 是 Agent-native Todo 与决策辅助工作台，不是通用项目管理系统。**
   `README.md` 明确写出 “Agent-native Todo and decision-assistance workbench”；`packages/shared/src/index.ts` 中 `PLANBEE_PRODUCT_POSITIONING.oneLine` 以代码常量固化同一定位。

2. **普通用户主导航被压缩为 `Todos -> Agent -> Council -> Docs`，`Settings` 是弱入口。**
   该边界同时出现在 `README.md`、`PLANBEE_PRODUCT_POSITIONING.ordinaryNavigation` 与 `apps/web/src/config/product-shell.ts` 的 `MAIN_PRODUCT_ROUTES`。

3. **Agent 写入产品数据必须经过 ActionPlan 与用户确认。**
   产品红线声明 Agent writes require ActionPlan；`createActionPlan()` 固定创建 `pending_confirmation` 且 `requiresConfirmation=true`；测试断言 pending plan 不写 Todo。

4. **当前运行态数据存储是内存 `Map`，Prisma/PostgreSQL 是持久化边界而非当前 API 实际存储层。**
   `PlanBeeProductStore` 只有 `todos/docs/actionPlans/skills` 四个 `Map`；`buildApp()` 默认注入 `createInMemoryProductStore()`；`packages/db/prisma/schema.prisma` 仅定义目标持久化模型。

### 1.2 架构边界图

```mermaid
flowchart LR
  U[User] --> W[apps/web<br/>React/Vite]
  W -->|/api/v1/*| A[apps/api<br/>Fastify]
  A --> S[(PlanBeeProductStore<br/>in-memory Map)]
  A --> T[/internal/agent-tools/v1/*/]
  A --> H[/internal/harness-callbacks/v1/*/]
  B[BeeLoop external harness<br/>scaffold integration] -.-> T
  B -.-> H
  P[agent/planbee-agent<br/>manifest/policies/cards] -. loaded by .-> B
  A -. target boundary .-> DB[(packages/db<br/>Prisma/PostgreSQL schema)]
  Q[apps/worker<br/>planned queues only] -. future async jobs .-> A
```

### 1.3 代码证据

**证据 A：产品定位与红线**

```md
<!-- README.md -->
PlanBee is an Agent-native Todo and decision-assistance workbench.

Todos -> Agent -> Council -> Docs

- Agent writes require an ActionPlan and explicit user confirmation.
- New Todo creation requires dedupe before final write.
- Council may advise and draft Markdown, but must not directly modify Todos.
```

行为解释：README 把系统定位、主导航和 Agent 写入边界写成产品红线，而不是可选 UI 设计。

**证据 B：共享常量把产品边界固化为代码契约**

```ts
// packages/shared/src/index.ts
export const PLANBEE_PRODUCT_POSITIONING = {
  oneLine: "Agent-native Todo and decision-assistance workbench",
  userPromise: "把混乱想法，变成清晰行动。",
  ordinaryNavigation: ["Todos", "Agent", "Council", "Docs"],
  weakNavigation: ["Settings"],
  defaultRoute: "/todos",
  redLines: [
    "Agent writes require user confirmation through ActionPlan.",
    "New Todo creation requires dedupe before final write.",
    "Council must not directly modify Todo data.",
    "Candidates and Reviews are chat cards, not ordinary pages.",
    "Harness and package internals are hidden behind Developer Mode.",
  ],
} as const;
```

行为解释：产品边界不仅存在于文档，还以共享包常量形式提供给前后端与守卫逻辑引用。

### 1.4 字段映射

| 概念 | 代码字段 / 配置 | 输入 | 状态变化 | 输出 / 副作用 |
|---|---|---|---|---|
| 产品定位 | `PLANBEE_PRODUCT_POSITIONING.oneLine` | 无 | 无 | 提供共享定位常量 |
| 普通导航 | `ordinaryNavigation` / `MAIN_PRODUCT_ROUTES` | 用户访问路由 | React Router 匹配页面 | 只暴露 Todos/Agent/Council/Docs |
| 弱入口 | `weakNavigation` / `SETTINGS_ROUTE` | 用户点击 Settings | 进入设置页 | 不进入普通主导航列表 |
| Agent 写入门禁 | `requiresConfirmation`, `status` | Agent proposal | `pending_confirmation -> executing -> executed/failed` | 确认后才写 Todo |
| 当前存储 | `PlanBeeProductStore` 四个 `Map` | API/Agent 操作 | `Map.set()` | 进程内状态变化，无持久化 |

---

## 2. 启动链路与运行时装配

### 2.1 结论

1. **根脚本定义三类运行入口：Web、API、Worker。**
   `npm run dev:web` 启动 Vite；`npm run dev:api` 用 `tsx apps/api/src/main.ts` 启动 Fastify；`npm run dev:worker` 启动 Worker scaffold。

2. **API 的启动中心是 `buildApp(productStore)`，所有路由模块共享同一个 `PlanBeeProductStore` 实例。**
   `buildApp()` 默认创建 in-memory store，并把它传入 todos/docs/dedupe/agent/action-plans/council/settings/internal-tool/harness/dev 路由注册函数。

3. **Web 启动先设置主题，再挂载 React Query Provider 与 Router。**
   `main.tsx` 写入 `document.documentElement.dataset.theme`；`AppQueryProvider` 包裹 `<App />`；`App.tsx` 再挂载 Router 与页面路由。

4. **Worker 当前只声明计划队列名，没有实际消费者。**
   `apps/worker/src/main.ts` 导出 `listPlannedQueues()`，非 test 环境只打印 ready 日志。

### 2.2 启动链路图

```mermaid
flowchart TD
  RootScripts[package.json scripts] --> WebDev[npm run dev:web]
  RootScripts --> ApiDev[npm run dev:api]
  RootScripts --> WorkerDev[npm run dev:worker]

  WebDev --> WebMain[apps/web/src/main.tsx]
  WebMain --> QueryProvider[AppQueryProvider]
  QueryProvider --> AppRoutes[App.tsx Routes]

  ApiDev --> ApiMain[apps/api/src/main.ts]
  ApiMain --> BuildApp[buildApp create Fastify]
  BuildApp --> ProductStore[createInMemoryProductStore]
  BuildApp --> RouteModules[register route modules]

  WorkerDev --> WorkerMain[apps/worker/src/main.ts]
  WorkerMain --> PlannedQueues[listPlannedQueues]
```

### 2.3 代码证据

**证据 A：根脚本定义启动与验证入口**

```json
// package.json
"scripts": {
  "dev": "npm run dev:web",
  "dev:web": "npm --workspace @planbee/web run dev",
  "dev:api": "tsx apps/api/src/main.ts",
  "dev:worker": "tsx apps/worker/src/main.ts",
  "build": "npm run build:web && npm run build:api && npm run build:worker",
  "build:web": "npm --workspace @planbee/web run build",
  "build:api": "tsc -p apps/api/tsconfig.json",
  "build:worker": "tsc -p apps/worker/tsconfig.json"
}
```

行为解释：仓库以 root workspace 脚本统一编排三个应用，不要求开发者进入子目录手工启动。

**证据 B：API 装配路由并注入 store**

```ts
// apps/api/src/main.ts
export function buildApp(productStore: PlanBeeProductStore = createInMemoryProductStore()): FastifyInstance {
  const app = Fastify({ logger: true, bodyLimit: 2 * 1024 * 1024 });

  app.get("/health", async () => ({ status: "ok", service: "planbee-api" }));

  app.register(async (routes) => registerTodosRoutes(routes, productStore), { prefix: "/api/v1/todos" });
  app.register(async (routes) => registerDocsRoutes(routes, productStore), { prefix: "/api/v1/docs" });
  app.register(async (routes) => registerDedupeRoutes(routes, productStore), { prefix: "/api/v1/dedupe" });
  app.register(async (routes) => registerAgentRoutes(routes, productStore), { prefix: "/api/v1/agent" });
  app.register(async (routes) => registerActionPlanRoutes(routes, productStore), { prefix: "/api/v1/agent/action-plans" });
  app.register(async (routes) => registerInternalAgentToolsRoutes(routes, productStore), { prefix: "/internal/agent-tools/v1" });
  return app;
}
```

行为解释：`productStore` 在 `buildApp()` 层创建或注入，然后传给各模块；这使测试可以传入隔离 store，也使当前运行态是单进程共享内存状态。

**证据 C：Web 启动设置主题并挂载 Provider**

```tsx
// apps/web/src/main.tsx
const storedTheme = window.localStorage.getItem('planbee-theme');
const initialTheme = storedTheme === 'light' || storedTheme === 'dark'
  ? storedTheme
  : window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
document.documentElement.dataset.theme = initialTheme;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppQueryProvider>
      <App />
    </AppQueryProvider>
  </StrictMode>,
);
```

行为解释：Web 首次渲染前即完成主题副作用；`AppQueryProvider` 是所有 feature hooks 的服务端状态缓存根。

### 2.4 字段映射

| 启动项 | 入口文件 | 输入 | 状态变化 | 输出 / 副作用 |
|---|---|---|---|---|
| Web | `apps/web/src/main.tsx` | `localStorage.planbee-theme`、系统主题 | `documentElement.dataset.theme` | React SPA 渲染 |
| API | `apps/api/src/main.ts` | `PLANBEE_API_PORT`、可选 store | Fastify route registry、内存 store | HTTP 服务 `0.0.0.0:4000` |
| Worker | `apps/worker/src/main.ts` | `NODE_ENV` | 无持久状态 | 打印 planned queues |
| Build | root `package.json` | npm scripts | `dist/`, `dist-api/`, `dist-worker/` | Web bundle + TS declarations |

---

## 3. Web Shell 与前端数据链路

### 3.1 结论

1. **Web Shell 的页面集合与产品边界一致。**
   `App.tsx` 只注册 `/todos`、`/agent`、`/council`、`/docs`、`/settings`，默认 `/` 跳转 `/todos`。

2. **UI 状态与服务端状态分层：Zustand 管理主题/面板，TanStack Query 管理 API 数据。**
   `store.ts` 不保存 Todo 列表；Todo/Docs/Agent mutations 成功后通过 query invalidation 刷新。

3. **Feature adapter 负责把后端 DTO 转换成页面视图模型。**
   后端 `TodoItem` 被映射为前端 `WorkItem`，`priority`、`type`、`linkedDocIds` 等字段在 adapter 层转换。

4. **右侧面板是跨路由 UI 状态，路由变化会自动关闭。**
   `AppShell` 监听 `location.pathname` 并调用 `closeRightPanel()`。

### 3.2 Web 数据链路图

```mermaid
flowchart LR
  User[User action] --> Page[Page component]
  Page --> Hook[feature hook<br/>React Query]
  Hook --> Adapter[feature api adapter]
  Adapter --> ApiClient[apiClient baseUrl=/api/v1]
  ApiClient --> Fastify[Fastify /api/v1]
  Fastify --> Store[(ProductStore Map)]
  Store --> Fastify
  Fastify --> Adapter
  Adapter --> ViewModel[WorkItem / AgentActionPlan / MarkdownDocument]
  ViewModel --> Page
  Page --> Zustand[Zustand UI state<br/>panel/theme/selectedItem]
```

### 3.3 代码证据

**证据 A：路由集合**

```tsx
// apps/web/src/App.tsx
<Routes>
  <Route path="/" element={<Navigate to="/todos" replace />} />
  <Route path="/todos" element={<Todos />} />
  <Route path="/agent" element={<AgentWorkspace />} />
  <Route path="/council" element={<Council />} />
  <Route path="/docs" element={<Docs />} />
  <Route path="/settings" element={<Settings />} />
  <Route path="*" element={<div className="p-8 text-[var(--text-muted)]">Page not found or under construction</div>} />
</Routes>
```

行为解释：没有 Dashboard/Candidates/Reviews/Harness 等普通路由，符合产品边界。

**证据 B：Zustand 只管理 UI 状态**

```ts
// apps/web/src/store.ts
export const useAppStore = create<AppState>((set) => ({
  theme: getInitialTheme(),
  setTheme: (theme) => {
    window.localStorage.setItem('planbee-theme', theme);
    set({ theme });
  },
  sidebarOpen: true,
  rightPanelOpen: false,
  rightPanelContent: null,
  selectedItem: null,
  openAgentPanel: () => set({ rightPanelOpen: true, rightPanelContent: 'agent', selectedItem: null }),
  openItemDetail: (item) => set({ rightPanelOpen: true, rightPanelContent: 'detail', selectedItem: item }),
  closeRightPanel: () => set({ rightPanelOpen: false, rightPanelContent: null, selectedItem: null }),
}));
```

行为解释：Zustand 管理主题、侧边栏、右侧面板和当前选中项；服务端 Todo 集合不在这里保存。

**证据 C：Todo adapter 把 API DTO 映射为 WorkItem**

```ts
// apps/web/src/features/todos/api.ts
export async function listTodos(filters: TodoListFilters = {}): Promise<WorkItem[]> {
  const response = await apiClient<ListTodosResponse>(`/todos/${query ? `?${query}` : ""}`)
  return response.items.map(mapApiTodoToWorkItem)
}

function mapApiTodoToWorkItem(todo: ApiTodoItem): WorkItem {
  return {
    id: todo.id,
    workspaceId: todo.workspaceId,
    kind: "todo",
    title: todo.title,
    status: todo.status,
    priority: mapPriority(todo.priority),
    type: { id: `type_${todo.type}`, name: todo.type },
    linkedDocIds: todo.linkedDocIds,
    sourceRawText: todo.sourceRawText,
    createdVia: todo.createdVia,
    updatedAt: todo.updatedAt,
  }
}
```

行为解释：前端不直接渲染 API DTO，而是在 feature 边界转换成页面需要的 `WorkItem` 结构。

### 3.4 字段映射

| 后端 `TodoItem` | 前端 `WorkItem` | 转换逻辑 | 副作用 |
|---|---|---|---|
| `id` | `id` | 原样复制 | 作为 React key / 操作目标 |
| `workspaceId` | `workspaceId` | 原样复制 | 当前默认 `default` |
| `title` | `title` | 原样复制 | Todo 标题 |
| `status` | `status` | 原样复制 | 分组 / checkbox 判断 |
| `priority` | `priority` | `mapPriority()` 生成 `{ id, code, name, rank }` | 排序与展示 |
| `type` | `type` | 包装为 `{ id: type_${todo.type}, name }` | Type 分组 |
| `linkedDocIds` | `linkedDocIds` | 原样复制 | 右侧详情显示 linked docs |
| `createdVia` | `createdVia` | 原样复制 | Agent 创建标记 |

---

## 4. 主执行链路：Agent 消息到 ActionPlan 确认写入

### 4.1 结论

1. **当前 Agent 主链是 API 内部 scaffold，不依赖真实 BeeLoop Run 才能完成 Todo 创建。**
   Web 直接调用 `/api/v1/agent/sessions/:sessionId/messages`，API 内部完成候选提取、查重与 ActionPlan 创建。

2. **候选提取是确定性文本拆分，不是 LLM 推理。**
   `extractTodoCandidatesFromMessage()` 按换行、分号切分，最多取 8 条，每条标题截断到 80 字。

3. **重复候选不会进入 `create_todo` actions。**
   `creatableCandidates` 只包含没有 duplicateMatches 的候选；重复项仍返回给 UI 展示。

4. **写入 Todo 只发生在用户确认后。**
   `createActionPlan()` 只写 `actionPlans` Map；`confirmAndExecuteActionPlan()` 才调用 executor 写 `todos` Map。

### 4.2 端到端主链时序图

```mermaid
sequenceDiagram
  participant U as User
  participant AW as AgentWorkspace
  participant FA as Web features/agent/api
  participant AR as API agent/routes
  participant APS as action-plan.service
  participant EX as action-plan-executor
  participant PS as ProductStore

  U->>AW: 输入 chatInput 并提交
  AW->>FA: sendAgentMessage({sessionId,message})
  FA->>AR: POST /api/v1/agent/sessions/:sessionId/messages
  AR->>AR: extractTodoCandidatesFromMessage()
  AR->>AR: findDuplicateMatches()
  AR->>APS: createActionPlan(creatableCandidates)
  APS->>PS: actionPlans.set(plan.id, pending plan)
  APS-->>AR: AgentActionPlan
  AR-->>FA: reply + understanding/candidate/duplicate/action_plan cards
  FA-->>AW: mapped AgentActionPlan/candidates/duplicates
  AW-->>U: 展示候选、重复项、确认卡片

  U->>AW: 点击确认执行
  AW->>FA: confirmAgentActionPlan(plan.id)
  FA->>APS: POST /api/v1/agent/action-plans/:planId/confirm
  APS->>PS: actionPlans.get(planId)
  APS->>EX: executeConfirmedAction(action)
  EX->>PS: todos.set(todo.id, todo)
  EX-->>APS: action.status=executed, result.todoId
  APS->>PS: actionPlans.set(planId, executedPlan)
  APS-->>FA: executed AgentActionPlan
  FA-->>AW: invalidate ["todos"]
```

### 4.3 代码证据

**证据 A：Web 提交消息与确认 ActionPlan**

```tsx
// apps/web/src/pages/AgentWorkspace.tsx
function handleSubmit() {
  const message = chatInput.trim()
  if (!message || sendAgentMessageMutation.isPending) return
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
    },
  )
}

function handleConfirmActionPlan() {
  confirmActionPlanMutation.mutate(actionPlan.id, {
    onSuccess: (confirmedPlan) => {
      setActionPlan(confirmedPlan)
      setCandidates([])
      setDuplicates([])
    },
  })
}
```

行为解释：Web 先把用户消息加入本地消息列表，再调用 Agent API；确认成功后清空候选与重复项，并更新 ActionPlan 状态。

**证据 B：API 创建 pending ActionPlan 并返回 cards**

```ts
// apps/api/src/modules/agent/routes.ts
const sourceRawText = body.message?.trim() || "未命名待办";
const candidates = extractTodoCandidatesFromMessage(productStore, sourceRawText);
const creatableCandidates = candidates.filter((candidate) => (candidate.duplicateMatches?.length ?? 0) === 0);
const duplicateMatches = candidates.flatMap((candidate) => candidate.duplicateMatches ?? []);
const plan = createActionPlan(productStore, {
  workspaceId: "default",
  sessionId,
  userMessage: sourceRawText,
  understanding: "我会先从输入中提取候选 Todo，并检查是否与现有事项重复；确认前不会写入数据库。",
  summary: `识别出 ${candidates.length} 条候选待办，其中 ${duplicateMatches.length} 条存在疑似重复。`,
  actions: creatableCandidates.map((candidate) => ({
    type: "create_todo",
    previewText: `新增：${candidate.title}`,
    payload: { title: candidate.title, sourceRawText: candidate.sourceRawText, sourceSessionId: sessionId },
  })),
});

reply.send({
  cards: [
    { type: "understanding", payload: { text: plan.understanding } },
    { type: "candidate_todo", payload: { candidates } },
    ...(duplicateMatches.length > 0 ? [{ type: "duplicate_check", payload: { matches: duplicateMatches } }] : []),
    { type: "action_plan", payload: plan },
  ],
  actionPlanId: plan.id,
});
```

行为解释：API 把重复候选从可执行 action 中排除，但仍将重复信息作为 UI card 返回，保证用户看见风险。

**证据 C：确认后执行写入**

```ts
// apps/api/src/domain/action-plan.service.ts
export function confirmAndExecuteActionPlan(productStore: PlanBeeProductStore, planId: string): AgentActionPlan {
  const plan = productStore.actionPlans.get(planId);
  if (!plan) throw new ActionPlanStateError("ActionPlan not found.");
  if (plan.status !== "pending_confirmation") {
    throw new ActionPlanStateError(`ActionPlan is not confirmable from status ${plan.status}.`);
  }

  const confirmedPlan: AgentActionPlan = {
    ...plan,
    status: "executing",
    confirmedAt: now,
    actions: plan.actions.map((action) => executeConfirmedAction(productStore, plan.workspaceId, action, now)),
  };

  const finalStatus: AgentActionPlanStatus = failed ? "failed" : "executed";
  const executedPlan = { ...confirmedPlan, status: finalStatus, executedAt: nowIso() };
  productStore.actionPlans.set(planId, executedPlan);
  return executedPlan;
}
```

```ts
// apps/api/src/domain/action-plan-executor.ts
const todo: TodoItem = {
  id: payload.id ?? createTodoId(),
  workspaceId,
  title: payload.title.trim(),
  status: payload.status ?? "active",
  priority: payload.priority ?? "P3",
  type: typeof payload.type === "string" ? payload.type : "整理",
  sourceRawText: typeof payload.sourceRawText === "string" ? payload.sourceRawText : undefined,
  sourceSessionId: typeof payload.sourceSessionId === "string" ? payload.sourceSessionId : undefined,
  createdVia: "agent",
  linkedDocIds: Array.isArray(payload.linkedDocIds) ? payload.linkedDocIds.filter((id): id is string => typeof id === "string") : [],
  createdAt: executedAt,
  updatedAt: executedAt,
};

productStore.todos.set(todo.id, todo);
return { ...action, status: "executed", result: { todoId: todo.id }, executedAt };
```

行为解释：状态机校验阻止重复确认；executor 只支持 `create_todo`，并把 `createdVia` 固定为 `agent`。

### 4.4 字段映射

| 阶段 | 输入字段 | 中间状态 | 输出字段 | 副作用 |
|---|---|---|---|---|
| Web 提交 | `chatInput` | `messages += user message` | `{ sessionId, message }` | 发起 POST |
| 候选提取 | `message` | `sourceRawText`, `candidates[]` | `TodoCandidate[]` | 无写入 |
| 查重 | `candidate.title` | `duplicateMatches[]` | `status=duplicate/pending` | 无写入 |
| 创建计划 | `creatableCandidates[]` | `AgentActionPlan.status=pending_confirmation` | `actionPlanId`, cards | `actionPlans.set()` |
| 用户确认 | `planId` | `executing` | `executed/failed` | 执行 actions |
| Todo 写入 | `action.payload` | `TodoItem` | `result.todoId` | `todos.set()` |

---

## 5. 能力子系统深潜

### 5.1 结论

1. **Todos 子系统支持手动 CRUD、搜索过滤、complete/archive；delete 当前等价 archive。**
   状态变化集中在 `productStore.todos.set()`。

2. **Docs 子系统支持 MarkdownDocument CRUD 与 Doc-Todo 双向链接。**
   `link-todo` 同时更新 `doc.linkedTodoIds` 和 `todo.linkedDocIds`。

3. **Dedupe 当前是标题完全一致匹配，不是语义向量查重。**
   虽然 DB schema 有 `embedding Unsupported("vector")?`，当前 API dedupe 不使用数据库或向量。

4. **Internal Agent Tool API 是能力 API，不暴露直接写 Todo 的工具。**
   工具请求先经过 token、agentId、idempotency 守卫；`action_plans.create` 只能创建 pending ActionPlan。

5. **Settings 保持写入确认硬约束。**
   即使请求传入 `writeConfirmationRequired=false`，合并结果仍强制为 `true`。

6. **Council 当前返回建议文本，不写 Todo；Worker 与 BeeLoop 都是 scaffold 边界。**

### 5.2 子系统协同图

```mermaid
flowchart TD
  API[Fastify API] --> Todos[Todos routes]
  API --> Docs[Docs routes]
  API --> Dedupe[Dedupe routes]
  API --> Agent[Agent BFF routes]
  API --> ActionPlans[ActionPlan routes]
  API --> Council[Council routes]
  API --> Settings[Settings routes]
  API --> Tools[Internal Agent Tool API]
  API --> Callbacks[Harness callbacks]

  Todos --> Store[(todos Map)]
  Docs --> Store
  ActionPlans --> PlanStore[(actionPlans Map)]
  Council --> SkillStore[(skills Map)]
  Settings --> SettingsState[priority/type/agentBehavior module state]
  Tools --> Guard[auth + context + idempotency]
  Guard --> ToolFns[tool functions]
  Callbacks --> EventBuffer[receivedBeeLoopEvents memory array]
```

### 5.3 代码证据

**证据 A：Todos 写入与状态更新**

```ts
// apps/api/src/modules/todos/routes.ts
app.post("/", async (request, reply) => {
  const body = request.body as Partial<TodoItem>;
  if (!body.title?.trim()) {
    reply.status(400).send(apiError("VALIDATION_ERROR", "title is required"));
    return;
  }

  const todo: TodoItem = {
    id: createTodoId(),
    workspaceId: body.workspaceId ?? "default",
    title: body.title.trim(),
    status: body.status ?? "active",
    priority: body.priority ?? "P3",
    type: body.type ?? "整理",
    createdVia: body.createdVia ?? "manual",
    linkedDocIds: body.linkedDocIds ?? [],
    createdAt: now,
    updatedAt: now,
  };
  productStore.todos.set(todo.id, todo);
  reply.status(201).send(todo);
});

function updateTodoStatus(...) {
  const updated: TodoItem = {
    ...todo,
    status,
    completedAt: status === "done" ? now : todo.completedAt,
    archivedAt: status === "archived" ? now : todo.archivedAt,
    updatedAt: now,
  };
  productStore.todos.set(todo.id, updated);
}
```

行为解释：手动创建默认 `createdVia=manual`；complete/archive 通过同一个状态更新函数设置时间字段。

**证据 B：Docs 与 Todos 双向链接**

```ts
// apps/api/src/modules/docs/routes.ts
app.post("/:docId/link-todo", async (request, reply) => {
  const doc = productStore.docs.get(docId);
  const todoId = (request.body as { todoId?: string }).todoId;
  if (!todoId || !productStore.todos.has(todoId)) {
    reply.status(404).send(apiError("TODO_NOT_FOUND", "Todo not found"));
    return;
  }
  const linkedTodoIds = Array.from(new Set([...doc.linkedTodoIds, todoId]));
  const updated = { ...doc, linkedTodoIds, updatedAt: nowIso() };
  productStore.docs.set(doc.id, updated);

  const todo = productStore.todos.get(todoId);
  if (todo) {
    productStore.todos.set(todo.id, { ...todo, linkedDocIds: Array.from(new Set([...todo.linkedDocIds, doc.id])), updatedAt: nowIso() });
  }

  return updated;
});
```

行为解释：一次 link 操作有两个状态副作用：Doc 侧增加 Todo ID，Todo 侧增加 Doc ID。

**证据 C：Internal Agent Tool 守卫**

```ts
// apps/api/src/internal-agent-tools/tool-request-guard.ts
export function authorizeAgentToolRequest(request: FastifyRequest, reply: FastifyReply): boolean {
  if (!requireAgentToolAuth(request, reply)) {
    return false;
  }

  try {
    const context = getAgentToolContext(request);
    assertPlanBeeAgent(context);
    if (!claimIdempotencyKey(context.idempotencyKey)) {
      reply.status(409).send(apiError("IDEMPOTENCY_CONFLICT", "Duplicate idempotency key"));
      return false;
    }
  } catch (error) {
    reply.status(403).send(apiError("TOOL_CALL_DENIED", message));
    return false;
  }

  return true;
}
```

行为解释：工具调用必须通过认证、agentId 断言和幂等键检查；重复 idempotency key 返回 409。

**证据 D：Settings 安全合并**

```ts
// apps/api/src/modules/settings/settings-state.ts
function mergeAgentBehaviorSettings(input: AgentBehaviorSettingsInput): AgentBehaviorSettings {
  const dedupeThreshold = typeof input.dedupeThreshold === "number" ? Math.max(input.dedupeThreshold, MIN_DEDUPE_THRESHOLD) : agentBehavior.dedupeThreshold;
  return {
    dedupeThreshold,
    writeConfirmationRequired: true,
    deleteSecondConfirm: input.deleteSecondConfirm ?? agentBehavior.deleteSecondConfirm,
  };
}
```

行为解释：调用者无法通过 settings API 关闭 Agent 写入确认；低于 `0.6` 的 dedupe threshold 会被抬高。

### 5.4 字段映射

| 子系统 | 输入 | 状态变化 | 输出 | 副作用 / 边界 |
|---|---|---|---|---|
| Todos | `title/status/priority/type` | `todos.set()` | `TodoItem` | 手动 CRUD 直接写 store |
| Docs | `title/content/sourceType` | `docs.set()` | `MarkdownDocument` | 支持软删除 `deletedAt` |
| Doc link | `docId,todoId` | `docs.set()` + `todos.set()` | updated doc | 双向链接 |
| Dedupe | `candidate.title` | 无 | `DuplicateMatch[]` | exact title match |
| Agent tools | headers + tool body | 视工具而定 | tool result | 先过 guard；不可执行 confirmed writes |
| Settings | `AgentBehaviorSettingsInput` | module-level `agentBehavior` | effective settings | 强制 confirmation |
| Harness callbacks | `runId`, event/status body | `receivedBeeLoopEvents.push()` | accepted | 内存事件缓冲 |
| Worker | 无 | 无 | queue names | 无消费者 |

---

## 6. 验证断言与质量门禁

### 6.1 结论

1. **当前 diagnostics/typecheck、tests、build 均已通过。**
   实测命令：`npm run typecheck; npm run test; npm run build`，全部成功。

2. **测试覆盖了关键安全断言：pending ActionPlan 不写 Todo，确认后才写入；Settings 不能关闭写入确认；候选提取能标出重复项。**

3. **CI 工作流与本地脚本一致，覆盖 static、product guard、agent boundary guard、tests、report。**

4. **验证后工作区干净。**
   `git status --short` 无输出。

### 6.2 验证流程图

```mermaid
flowchart LR
  Source[Source tree] --> Typecheck[npm run typecheck<br/>web/api/worker tsc]
  Typecheck --> Tests[npm run test<br/>4 API tests]
  Tests --> Build[npm run build<br/>web vite + api/worker tsc]
  Build --> GitClean[git status --short<br/>no output]
  CI[.github/workflows/ci.yml] --> Static[ci:static]
  CI --> ProductGuard[ci:product]
  CI --> ContractGuard[ci:contracts]
  CI --> CITests[ci:test]
```

### 6.3 代码证据

**证据 A：测试脚本与构建脚本**

```json
// package.json
"lint": "tsc -p apps/web/tsconfig.json && tsc -p apps/api/tsconfig.json && tsc -p apps/worker/tsconfig.json",
"typecheck": "npm run lint",
"test": "tsx apps/api/src/domain/action-plan.service.test.ts && tsx apps/api/src/modules/settings/settings-state.test.ts && tsx apps/api/src/modules/agent/routes.test.ts && tsx apps/api/src/shared/errors.test.ts",
"ci:static": "npm run lint && npm run build",
"ci:contracts": "node scripts/ci/agent-boundary-guard.mjs",
"ci:test": "npm run test",
"ci:local": "npm run ci:discover && npm run ci:doctor && npm run ci:static && npm run ci:product && npm run ci:contracts && npm run ci:test && npm run ci:report"
```

行为解释：本地 `typecheck/test/build` 与 CI static/test 合流；Agent 边界另有 `agent-boundary-guard.mjs`。

**证据 B：ActionPlan 安全测试**

```ts
// apps/api/src/domain/action-plan.service.test.ts
assert.equal(store.todos.size, initialTodoCount, "pending ActionPlan must not write Todos");
assert.equal(plan.status, "pending_confirmation");

const executed = confirmAndExecuteActionPlan(store, plan.id);

assert.equal(executed.status, "executed");
assert.equal(store.todos.size, initialTodoCount + 1, "confirmed ActionPlan creates Todo exactly once");
```

行为解释：测试明确验证“创建计划不写 Todo；确认后才增加 Todo”。

**证据 C：Settings 安全测试**

```ts
// apps/api/src/modules/settings/settings-state.test.ts
assert.equal(readAgentBehaviorSettings().writeConfirmationRequired, true);

const unsafeBehavior = updateAgentBehaviorSettings({ dedupeThreshold: 0.1, writeConfirmationRequired: false, deleteSecondConfirm: false });
assert.equal(unsafeBehavior.dedupeThreshold, 0.6, "dedupe threshold keeps the scaffold safety floor");
assert.equal(unsafeBehavior.writeConfirmationRequired, true, "Agent writes remain confirmation-gated");
```

行为解释：即使传入不安全配置，实际结果仍保留确认门禁与 dedupe 下限。

### 6.4 字段映射

| 验证断言 | 测试 / 命令 | 被验证机制 | 当前结果 |
|---|---|---|---|
| TypeScript 诊断 | `npm run typecheck` | Web/API/Worker tsconfig | 通过 |
| ActionPlan 不提前写入 | `action-plan.service.test.ts` | `createActionPlan()` 只写 actionPlans | 通过 |
| 确认后写 Todo | `action-plan.service.test.ts` | `confirmAndExecuteActionPlan()` + executor | 通过 |
| Settings 安全地板 | `settings-state.test.ts` | threshold clamp + confirmation true | 通过 |
| 候选重复识别 | `routes.test.ts` | extract + duplicate match | 通过 |
| API 错误格式 | `errors.test.ts` | `apiError()` | 通过 |
| 构建 | `npm run build` | Vite + api/worker tsc | 通过 |
| 工作区清洁 | `git status --short` | 无验证产物改动 | 通过 |

---

## 7. 证据索引

| 结论 ID | 关键结论 | 交叉证据 1 | 交叉证据 2 | 行为解释 |
|---|---|---|---|---|
| C1 | PlanBee 是 Agent-native Todo/decision workbench | `README.md` | `packages/shared/src/index.ts` | 文档与代码常量一致定义定位 |
| C2 | 普通导航是 Todos/Agent/Council/Docs | `README.md` | `apps/web/src/config/product-shell.ts` | 产品边界在 UI 配置中落地 |
| C3 | `/` 默认到 `/todos` | `packages/shared/src/index.ts` | `apps/web/src/App.tsx` | 常量与路由实现一致 |
| C4 | API 用 Fastify 并统一注册路由 | `apps/api/src/main.ts` | `package.json` | root script 启动该入口，build 使用 api tsconfig |
| C5 | 当前运行态 store 是内存 Map | `apps/api/src/product-store/product-store.ts` | `apps/api/src/product-store/in-memory-product-store.ts` | 四个 Map 承载产品状态 |
| C6 | DB schema 是持久化边界但未接入主 API | `packages/db/prisma/schema.prisma` | `apps/api/src/main.ts` | schema 存在，运行态仍注入内存 store |
| C7 | Web 使用 React Query 管服务端状态 | `apps/web/src/main.tsx` | `apps/web/src/lib/query-client.tsx` | Provider 包裹 App，QueryClient 设置 staleTime |
| C8 | Zustand 管 UI 状态 | `apps/web/src/store.ts` | `apps/web/src/components/layout/AppShell.tsx` | AppShell 读取 theme/rightPanel 并在路由变化关闭面板 |
| C9 | Todo API DTO 映射为 WorkItem | `apps/web/src/features/todos/api.ts` | `apps/web/src/types.ts` | adapter 转换字段供 UI 使用 |
| C10 | Agent 消息入口是 session-scoped | `apps/web/src/features/agent/api.ts` | `apps/api/src/modules/agent/routes.ts` | Web 与 API 路径一致 |
| C11 | 候选提取是文本拆分 | `apps/api/src/modules/agent/routes.ts` | `apps/api/src/modules/agent/routes.test.ts` | 测试验证两行输入生成两候选并识别重复 |
| C12 | ActionPlan 创建不写 Todo | `apps/api/src/domain/action-plan.service.ts` | `apps/api/src/domain/action-plan.service.test.ts` | 只 `actionPlans.set()`，Todo count 不变 |
| C13 | 确认后才写 Todo | `apps/api/src/domain/action-plan.service.ts` | `apps/api/src/domain/action-plan-executor.ts` | confirm 后 executor `todos.set()` |
| C14 | 只支持 `create_todo` 执行 | `apps/api/src/domain/action-plan-executor.ts` | `packages/shared/src/index.ts` | shared 定义多 action type，executor 当前只实现 create_todo |
| C15 | Internal tools 有统一 preHandler | `apps/api/src/internal-agent-tools/routes.ts` | `apps/api/src/internal-agent-tools/tool-request-guard.ts` | 所有工具先过授权守卫 |
| C16 | Agent 不能执行 confirmed write | `agent/planbee-agent/policies/permissions.yaml` | `packages/policy-contracts/src/index.ts` | YAML 与 TS deny pattern 都禁止 `action_plans.execute_confirmed` |
| C17 | Settings 强制 confirmation true | `apps/api/src/modules/settings/settings-state.ts` | `apps/api/src/modules/settings/settings-state.test.ts` | 输入 false 仍输出 true |
| C18 | Docs link 双向同步 | `apps/api/src/modules/docs/routes.ts` | `apps/web/src/features/docs/hooks.ts` | API 双写，前端同时 invalidate docs/todos |
| C19 | Council 不写 Todo | `apps/api/src/modules/council/routes.ts` | `agent/planbee-agent/policies/council-no-write-policy.yaml` | 路由只返回建议文本，策略禁止修改 Todo |
| C20 | Worker 是 scaffold | `apps/worker/src/main.ts` | `package.json` | 启动脚本存在，但只列 planned queues |
| C21 | BeeLoop 集成是 client/callback scaffold | `apps/api/src/integrations/beeloop.client.ts` | `apps/api/src/modules/harness-callbacks/routes.ts` | 有 createRun 与 callback 接收，但主 Agent path 未调用 |
| C22 | CI 覆盖静态、产品、契约、测试、报告 | `.github/workflows/ci.yml` | `package.json` | workflow 调用 root ci scripts |

---

## 8. 验证报告

### 8.1 通过项

| 类别 | 命令 / 来源 | 结果 |
|---|---|---|
| diagnostics / typecheck | `npm run typecheck` | 通过；执行 web/api/worker 三个 tsconfig |
| tests | `npm run test` | 通过；4 个 API 测试均打印 passed |
| build | `npm run build` | 通过；Vite web build + api/worker tsc |
| 工作区状态 | `git status --short` | 无输出，验证未留下文件改动 |
| 委派探索 | `coding-codebase-explorer` | 已返回结构、主链、证据与限制 |
| 独立评审 | `coding-reviewer` | OKAY，无阻塞；确认覆盖方案可交付 |

### 8.2 实测输出摘要

```text
npm run typecheck
> tsc -p apps/web/tsconfig.json && tsc -p apps/api/tsconfig.json && tsc -p apps/worker/tsconfig.json
通过

npm run test
action-plan.service.test passed
settings-state.test passed
agent routes extraction test passed
errors.test passed

npm run build
vite build ✓
build:api ✓
build:worker ✓

git status --short
(no output)
```

### 8.3 未通过项

无。

### 8.4 待补项

这些不是当前文档交付失败项，而是实现后续需要补齐的工程项：

1. API 接入 Prisma repository，替代内存 Map。
2. BeeLoop Run 真正接入 Agent 主链。
3. Dedupe 从 exact title match 演进到语义/向量或可解释相似度机制。
4. Worker 接入真实队列消费者。
5. Internal Agent Tool 增加 capability token、workspace authorization、audit log 持久化。
6. Settings Web 页面接入后端 settings API。
7. Docs 创建、保存、关联交互补齐完整产品行为。

---

## 9. 风险与后续补查清单

| 风险 / 容易误解点 | 当前事实 | 影响 | 后续补查 |
|---|---|---|---|
| 误以为当前已使用数据库 | API 默认 `createInMemoryProductStore()` | 服务重启数据丢失 | 查 repository/prisma 接入 PR |
| 误以为 Agent 主链已走 BeeLoop | `AgentWorkspace -> /api/v1/agent/...` 当前由 API 内部处理 | 真实 Agent runtime 未闭环 | 补查 BeeLoopClient 调用点 |
| 误以为 Dedupe 是语义查重 | 当前标题小写完全匹配，similarity 固定 `0.95` | 重复识别能力有限 | 引入 embedding / similarity service |
| 误以为 Worker 已消费任务 | Worker 只声明 planned queues | 异步任务不会执行 | 增加队列框架与 processor |
| Internal token 可空 | `PLANBEE_AGENT_TOOL_TOKEN` 未配置时 auth 返回 true | 生产需强制配置 | 部署/CI 增加环境检查 |
| 幂等键无 TTL | `seenKeys` 是进程内 Set | 长期运行可能增长；重启丢失 | 换 Redis/DB 幂等表 |
| Council 仍是 scaffold | 返回固定建议文本，不调用真实 skill 推理 | 决策能力有限 | 接 BeeLoop decision_council mode |
| Docs UI 部分只读 | DocEditor textarea readOnly；创建保存未完整实现 | Docs 产品闭环未完成 | 补 CRUD mutation 与保存流 |

---

## 10. 收口状态

- 已完成：当前工程框架视图与实现深潜文档。
- 修改位置：`docs/project-view/framework-view-and-implementation-deep-dive.md`。
- 是否有委派 / 评审：有；使用 `coding-codebase-explorer` 做只读探索，使用 `coding-reviewer` 做独立评审。
- diagnostics：`npm run typecheck` 通过。
- tests：`npm run test` 通过。
- build / typecheck：`npm run build` 通过；typecheck 同上。
- 风险 / 假设：本文只陈述当前源码可证实事实；对 Prisma、BeeLoop、Worker 均按 scaffold/边界描述，不写成已实现。
