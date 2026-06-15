# Honeydo 当前实现基线

> 生成日期：2026-05-16  
> 范围：本文件只描述当前仓库中已经存在的实现、脚手架和规划边界，不把产品目标或架构愿景写成既成事实。

## 1. 实现状态总览

| 区域 | 当前状态 | 说明 |
| --- | --- | --- |
| Web 产品界面 | scaffold + 部分 implemented UI | React/Vite 应用已能渲染 Todos、Agent、Council、Docs、Settings 路由；Todos / Agent / Council / Docs / Settings 已开始通过 feature adapter 连接 Fastify API，部分页面内容仍保留 mock 或 scaffold。 |
| API 服务 | implemented scaffold | Fastify 服务已注册产品 API、内部 Agent Tool API、Harness callback 和 dev API；运行态使用 Prisma/PostgreSQL-backed ProductStore；in-memory 仅保留为单元测试 fixture，file-backed runtime 已移除。 |
| ActionPlan 写入门禁 | partially implemented | Agent 消息会生成 `pending_confirmation` ActionPlan；确认后可执行 `create_todo`。其他 action type 目前返回 failed。 |
| Dedupe | scaffold | 只做标题完全一致匹配，返回固定相似度 `0.95`。 |
| Docs | partially implemented | API 支持 MarkdownDocument CRUD、聊天草稿和 Todo 链接；Web 支持文档列表、创建手动笔记、编辑保存、轻量预览、复制 Markdown，以及在 Docs 页面内关联 / 解除关联 Todo。 |
| Council | scaffold + API-backed UI | API 返回启用的 skill，并生成固定建议文本；Web 可向 session 发送消息并将对话保存为 `sourceType=decision_council` 的 Doc；Council 不写 Todo。 |
| Settings | partially implemented | 后端维护内存态 priority/type/agent behavior/Council skill settings；Web Settings 已连接 Settings API，可编辑 taxonomy、Agent behavior 和 Council skill enablement；Developer Mode 仍是本地 UI gate。 |
| Waggle 集成 | partially implemented | `@crewbeelab/waggle-sdk` 已接入 `SdkWaggleRunGateway`；Agent route 会创建本地 AgentRun，并在 `HONEYDO_WAGGLE_CREATE_RUN=true` 时通过 SDK-first gateway 创建外部 Waggle run，HTTP client 保留为 fallback。 |
| Worker | scaffold | 只暴露计划队列名并打印 ready 日志，没有消费队列。 |
| DB / 部署 | partially implemented | Prisma 7 schema、initial migration、PostgreSQL/pgvector 本地运行态已接入；Helm chart、Caddy/K3s helper 存在但仍不是完整 chart template。 |

## 2. 目录结构基线

```text
Honeydo/
  apps/
    web/                         React + Vite + TypeScript 前端应用
      src/
        App.tsx                  路由入口：/todos、/agent、/council、/docs、/settings
        main.tsx                 React root、QueryProvider、初始 theme
        components/              layout、product card、基础 UI 组件
        config/product-shell.ts  产品导航边界配置
        features/                todos/agent/council/docs 的 API adapter、hooks、types 与部分 mock fallback
        pages/                   Todos、AgentWorkspace、Council、Docs、Settings 页面
        store.ts                 Zustand UI 状态
    api/                         Fastify API 服务
      src/
        main.ts                  `buildApp()` 与路由注册
        domain/                  ActionPlan 创建、确认、执行逻辑
        integrations/            Waggle HTTP fallback client
        internal-agent-tools/    内部 Agent Tool 路由、鉴权和工具实现
        modules/                 todos/docs/dedupe/agent/action-plans/council/settings/dev/waggle-callbacks
        product-store/           `HoneydoProductStore`、Prisma-backed adapter 与 dev/test fixtures
        shared/                  errors、ids、idempotency、time
    worker/                      Worker 边界 scaffold
  packages/
    shared/                      共享 DTO / domain type
    api-client/                  通用 fetch client boundary
    db/                          Prisma/PostgreSQL schema boundary
    repositories/                Repository interface boundary for V0.3 PostgreSQL migration
    policy-contracts/            Agent capability / permission type boundary
    ui-contracts/                Agent chat card contract README
  agent/product-integrations/    Honeydo ProductIntegration Waggle v0.7 source
  agent/packages/                honeydo.* AgentPackage CAP v0.2 sources
  agent/honeydo-agent/           HoneydoAgent card schemas and package-level resources
  infra/charts/honeydo/          Helm chart skeleton / values
  infra/                         Caddy / K3s helper skeleton
  docs/                          架构、产品和工程文档
  tests/e2e/                     Playwright product acceptance tests
```

## 3. 运行与框架基线

### Root scripts

`package.json` 当前定义：

- `npm run dev:web`：启动 `@honeydo/web`，Vite 端口 3000。
- `npm run dev:api`：用 `tsx apps/api/src/main.ts` 启动 Fastify，默认端口 4000。
- `npm run dev:worker`：启动 worker scaffold。
- `npm run lint` / `npm run typecheck`：依次运行 web、api、worker 的 TypeScript 检查。
- `npm run test`：运行 API 侧三个 `tsx` 测试文件。
- `npm run build`：构建 web，并为 api/worker 生成声明输出。

### 当前技术栈

- Web：React 19、React Router、Vite 6、TypeScript、Tailwind Vite plugin、TanStack Query、Zustand、lucide-react。
- API：Fastify 5、TypeScript、tsx。
- Shared：workspace alias `@honeydo/shared`。
- DB boundary：Prisma schema 指向 PostgreSQL，并声明 pgvector 字段；当前 API 默认使用 Prisma Client + PostgreSQL adapter。
- Deployment boundary：K3s/Helm/Caddy 文件存在，当前不是可完整部署模板集合。

## 4. Web 当前实现

### 4.1 App shell 与路由

- `apps/web/src/main.tsx`
  - 读取 `localStorage.honeydo-theme` 或系统偏好，写入 `document.documentElement.dataset.theme`。
  - 用 `AppQueryProvider` 包裹 `<App />`。
- `apps/web/src/App.tsx`
  - 使用 `BrowserRouter`。
  - `/` 重定向到 `/todos`。
  - 已注册 `/todos`、`/agent`、`/council`、`/docs`、`/settings`。
- `apps/web/src/config/product-shell.ts`
  - `MAIN_PRODUCT_ROUTES`：Todos、Agent、Council、Docs。
  - `SETTINGS_ROUTE`：Settings，标记为弱入口。
  - `FORBIDDEN_ORDINARY_ROUTES`：Dashboard、Candidates、Reviews、Harness、Packages、Tools、Runs、Ideas 等不作为普通导航。

### 4.2 页面与数据源

- `pages/Todos.tsx`
  - 使用 `useTodosQuery()` 读取 todos。
  - 支持 priority/type 两种分组视图。
  - 搜索框、完整 Add Todo 表单与 Filters 面板已连接 API；新增支持 title、description、priority、type、dueAt，Filters 支持 status、priority、type、createdVia、due date 范围。
  - 点击 Todo 通过 Zustand `openItemDetail()` 打开右侧详情；详情可编辑 title/description/status/priority/type/dueAt，可完成、归档、删除（MVP 映射为 archive），可关联/解除关联已有 Doc。
- `pages/AgentWorkspace.tsx`
  - composer 可提交到 `/api/v1/agent/sessions/:sessionId/messages`。
  - 写入类响应会展示 `AgentUnderstandingCard`、`TodoCandidateCard`、`DuplicateInlineCard` 与 `AgentActionCard`。
  - ActionPlan 可通过 `/api/v1/agent/action-plans/:planId/confirm` 确认执行，并刷新 Todos query。
- `pages/Council.tsx`
  - 使用 `useCouncilSessionQuery()` 读取 API skill 列表；失败或未加载时 fallback 到 mock。
  - 渲染 skill tabs、免责声明、固定欢迎消息和 API-backed council messages。
  - composer 调用 `/api/v1/council/sessions/:sessionId/messages`；API 当前仍返回固定建议文本。
  - “Summarize to Doc” 调用 Docs create mutation，保存 `sourceType=decision_council` 的 MarkdownDocument。
- `pages/Docs.tsx`
  - 使用 `useDocsQuery()` 读取 API docs。
  - 渲染文档列表、编辑器和基于当前 markdown 内容的轻量 preview toggle。
  - 支持创建手动笔记、编辑保存和复制当前 Markdown。
  - 支持打开 Linked Todos 面板，搜索 Todo 并调用 link/unlink mutation 维护 Doc-Todo 关联。
- `pages/Settings.tsx`
  - 使用 Settings feature hooks 读取 `/api/v1/settings/` 和 `/api/v1/settings/council-skills`。
  - 支持保存 priority 名称/默认项、创建/更新/删除 type、更新 dedupe threshold 与 delete second confirm、启停 Council skill。
  - `writeConfirmationRequired` 在 UI 中只读锁定；后端仍强制该值为 true。
  - Developer Mode 仍是本地 UI gate，没有新增普通 Harness 导航入口。

### 4.3 前端数据层现状

- `features/todos/api.ts`：通过 `apiClient` 调用 `/api/v1/todos/`，在 feature 边界把后端 `TodoItem` 映射为前端 `WorkItem`；支持 list/create/update/complete/archive。
- `features/agent/api.ts`：保留部分 mock helper，同时新增 Agent message submit、candidate/duplicate card 解析与 ActionPlan confirm API adapter。
- `features/docs/api.ts`：通过 `apiClient` 调用 `/api/v1/docs/`，将后端 `MarkdownDocument` 映射为前端 Doc view model；支持 create/update/link/unlink Todo。
- `features/council/api.ts`：通过 `apiClient` 调用 `/api/v1/council/skills` 和 `/api/v1/council/sessions/:sessionId/messages`，将后端 skill / message response 映射为前端 Council view model。
- `features/settings/api.ts` / `hooks.ts` / `types.ts`：通过 `apiClient` 调用 Settings priority/type/agent behavior/Council skill endpoints，并用 TanStack Query 管理缓存刷新。
- `apps/web/src/lib/api-client.ts` 和 `packages/api-client/src/index.ts` 都提供了 `apiClient<T>()` fetch wrapper；当前 Web feature 使用的是 `apps/web/src/lib/api-client.ts`。
- `apps/web/vite.config.ts` 已为开发环境配置 `/api`、`/internal`、`/dev/api` 代理到 `localhost:4000`。

## 5. API 当前实现

### 5.1 Fastify app 入口

`apps/api/src/main.ts` 暴露：

- `buildApp(productStore = createInMemoryProductStore())`
- `app`

注册路由：

| Prefix | 注册函数 | 状态 |
| --- | --- | --- |
| `/health` | inline | implemented |
| `/api/v1/todos` | `registerTodosRoutes` | implemented scaffold |
| `/api/v1/docs` | `registerDocsRoutes` | implemented scaffold |
| `/api/v1/dedupe` | `registerDedupeRoutes` | scaffold |
| `/api/v1/agent` | `registerAgentRoutes` | scaffold |
| `/api/v1/agent/action-plans` | `registerActionPlanRoutes` | partially implemented |
| `/api/v1/council` | `registerCouncilRoutes` | scaffold |
| `/api/v1/settings` | `registerSettingsRoutes` | partially implemented |
| `/internal/agent-tools/v1` | `registerInternalAgentToolsRoutes` | scaffold |
| `/internal/waggle-callbacks/v1` | `registerWaggleCallbacksRoutes` | scaffold |
| `/dev/api/v1` | `registerDevRoutes` | scaffold |

### 5.2 Product store

- `HoneydoProductStore` interface：
  - `todos: Map<string, TodoItem>`
  - `docs: Map<string, MarkdownDocument>`
  - `actionPlans: Map<string, AgentActionPlan>`
  - `skills: Map<string, AdvisorSkill>`
- `createInMemoryProductStore()`：
  - seed 一个 Todo：`todo_seed_1`。
  - docs 和 actionPlans 初始为空。
  - seed 一个 Council skill：`jobs_product_lens`。

当前限制：所有数据只在进程内存中，服务重启即丢失；没有 workspace 隔离查询、认证用户体系或数据库事务。

### 5.3 Todos API

文件：`apps/api/src/modules/todos/routes.ts`

- `GET /api/v1/todos/`
  - 支持 query：`search`、`status`、`priority`、`type`、`createdVia`、`dueFrom`、`dueTo`。
  - `search` 覆盖 title、description、type、sourceRawText。
  - 过滤 `deletedAt`。
  - 返回 `{ items, total }`。
- `POST /api/v1/todos/`
  - 校验 `title`。
  - 生成 `todo_${randomUUID()}`。
  - 默认 `workspaceId=default`、`status=active`、`priority=P3`、`type=整理`、`createdVia=manual`。
- `GET /api/v1/todos/:todoId`
- `PATCH /api/v1/todos/:todoId`
- `POST /api/v1/todos/:todoId/complete`
- `POST /api/v1/todos/:todoId/archive`
- `DELETE /api/v1/todos/:todoId`
  - 当前 delete 行为等同 archive，不设置 `deletedAt`。

### 5.4 Docs API

文件：`apps/api/src/modules/docs/routes.ts`

- MarkdownDocument CRUD：`GET /`、`POST /`、`GET /:docId`、`PATCH /:docId`、`DELETE /:docId`。
- `POST /from-chat/draft`：返回未持久化 Markdown 草稿。
- `POST /from-chat`：创建 `sourceType=agent_chat` 的 MarkdownDocument。
- `POST /:docId/link-todo`：把 Todo 链到 Doc，并同步更新 Todo 的 `linkedDocIds`。
- `DELETE /:docId/link-todo/:todoId`：移除 Doc 侧 `linkedTodoIds`，并同步移除 Todo 侧 `linkedDocIds`。

### 5.5 Agent 与 ActionPlan

文件：

- `apps/api/src/modules/agent/routes.ts`
- `apps/api/src/modules/action-plans/routes.ts`
- `apps/api/src/domain/action-plan.service.ts`
- `apps/api/src/domain/action-plan-executor.ts`

核心函数 / 类：

- `createActionPlan(productStore, input)`
  - 创建 `AgentActionPlan`。
  - 固定初始 `status="pending_confirmation"`。
  - 固定 `requiresConfirmation=true`。
  - 为 action 补 `action_${randomUUID()}` 和 `status="pending"`。
- `confirmAndExecuteActionPlan(productStore, planId)`
  - 只允许从 `pending_confirmation` 确认。
  - 先转为 `executing`，再执行 action。
  - 若任一 action failed，则最终 `status="failed"`，否则 `status="executed"`。
- `ActionPlanStateError`
  - 用于不存在或状态不允许的 ActionPlan。
- `executeConfirmedAction(productStore, workspaceId, action, executedAt)`
  - 当前只支持 `create_todo`。
  - 其他 action type 返回 `status="failed"` 和 `Unsupported action type`。
- `executeCreateTodoAction(...)`
  - 校验 `payload.title`。
  - 写入 `TodoItem`，`createdVia="agent"`。

Agent 路由现状：

- `GET /api/v1/agent/sessions`：返回空列表。
- `POST /api/v1/agent/sessions`：返回 `session_${Date.now()}`。
- `GET /api/v1/agent/sessions/:sessionId`：返回基本 session 信息。
- `POST /api/v1/agent/sessions/:sessionId/messages`：按换行/分号拆分用户输入为多个候选 Todo，执行标题完全一致查重；返回 understanding、candidate、duplicate、action_plan cards。ActionPlan 只包含未重复候选的 `create_todo` actions，确认前不写 Todo。
- `GET /api/v1/agent/sessions/:sessionId/events`：立即返回一个 SSE `ready` 事件后结束。

ActionPlan 路由现状：

- `GET /api/v1/agent/action-plans/:planId`
- `POST /api/v1/agent/action-plans/:planId/confirm`
- `POST /api/v1/agent/action-plans/:planId/cancel`
- `POST /api/v1/agent/action-plans/:planId/revise`

### 5.6 Dedupe

文件：`apps/api/src/modules/dedupe/routes.ts`

- `POST /api/v1/dedupe/check`
  - 读取 `candidate.title`。
  - 与当前非 deleted、非 archived Todo 做小写标题完全匹配。
  - 返回 `DuplicateMatch[]`，相似度固定 `0.95`，建议固定 `ask_user`。

### 5.7 Council

文件：`apps/api/src/modules/council/routes.ts`

- `GET /api/v1/council/skills`：返回 enabled skills。
- `GET /api/v1/council/sessions`：返回空列表。
- `POST /api/v1/council/sessions`：返回 `council_${Date.now()}`。
- `POST /api/v1/council/sessions/:sessionId/messages`：返回固定中文建议文本。

当前没有真实多 skill 推理，也不写 Todo。

### 5.8 Settings

文件：

- `apps/api/src/modules/settings/routes.ts`
- `apps/api/src/modules/settings/settings-state.ts`

核心状态 / 函数：

- `priorities`：P1、P2、P3、P4；P3 为默认。
- `types`：整理、开发、沟通、决策。
- `agentBehavior`：`dedupeThreshold=0.82`、`writeConfirmationRequired=true`、`deleteSecondConfirm=true`。
- `readSettingsState()`
- `replacePriorities(nextPriorities)`
- `createTypeConfig(input)`
- `updateTypeConfig(typeId, input)`
- `deleteUnusedTypeConfig(typeId, todos)`
- `readAgentBehaviorSettings()`
- `updateAgentBehaviorSettings(input)`
  - `dedupeThreshold` 最低限制为 `0.6`。
  - `writeConfirmationRequired` 永远保持 `true`。

路由：

- `GET/PATCH /api/v1/settings/`
- `GET /api/v1/settings/priorities`
- `PATCH /api/v1/settings/priorities`
- `GET /api/v1/settings/types`
- `POST /api/v1/settings/types`
- `PATCH /api/v1/settings/types/:typeId`
- `DELETE /api/v1/settings/types/:typeId`
- `GET/PATCH /api/v1/settings/agent-behavior`
- `GET /api/v1/settings/council-skills`
- `PATCH /api/v1/settings/council-skills/:skillId`

### 5.9 Internal Agent Tools

文件：

- `apps/api/src/internal-agent-tools/routes.ts`
- `apps/api/src/internal-agent-tools/honeydo-agent-tools.ts`
- `apps/api/src/internal-agent-tools/tool-request-guard.ts`
- `apps/api/src/internal-agent-tools/auth.ts`
- `apps/api/src/internal-agent-tools/tool-context.ts`
- `apps/api/src/internal-agent-tools/tool-names.ts`

鉴权 / guard：

- `requireAgentToolAuth(request, reply)`
  - 如果没有设置 `HONEYDO_AGENT_TOOL_TOKEN`，当前直接放行。
  - 设置 token 后要求 `Authorization: Bearer <token>`。
- `getAgentToolContext(request)`
  - 从 headers 读取 `x-waggle-workspace-id`、`x-waggle-actor-user-id`、`x-waggle-agent-package-id`、`x-waggle-run-id`、`x-waggle-session-id`、`x-waggle-idempotency-key`、`x-waggle-run-permission-boundary-id`。
  - 默认 `workspaceId=default`、`actorUserId=dev-user`、`agentId=honeydo.todo-manager`。
- `assertHoneydoAgent(context)`
  - 只允许 `honeydo.todo-manager`、`honeydo.decision-council`、`honeydo.docs-assistant`、`honeydo.chat-assistant`。
- `claimIdempotencyKey(key)`
  - 内存 Set 去重；缺失 key 时放行。

当前工具名：

- `todos.search`
- `todos.get`
- `settings.get_taxonomy`
- `todos.build_candidate`
- `dedupe.check`
- `action_plans.create`
- `docs.draft_from_chat`
- `docs.draft_decision_note`
- `docs.propose_link_todos`

工具实现现状：

- `searchTodosForAgent()`：按标题/描述包含查询，默认 limit 10。
- `getTodoForAgent()`：按 todoId 读取。
- `getAgentReadableTaxonomy()`：返回固定 priority/type 和写入/查重要求。
- `buildTodoCandidatesFromText()`：把输入文本截断为一个 candidate。
- `checkTodoDuplicatesForAgent()`：标题完全一致匹配。
- `createPendingActionPlanForAgent()`：调用 `createActionPlan()`。
- `draftDocumentFromAgentChat()`：返回固定 Markdown 模板。
- `draftDecisionNoteFromCouncil()`：返回固定 Decision Note 模板。
- `proposeTodoLinksForDocument()`：当前返回空 `todoIds`。

### 5.10 Waggle callbacks 与 Dev API

Waggle callbacks：`apps/api/src/modules/waggle-callbacks/routes.ts`

- `POST /internal/waggle-callbacks/v1/runs/:runId/events`
  - 把 body 和 `receivedAt` 存到进程内数组，返回 202。
- `PATCH /internal/waggle-callbacks/v1/runs/:runId/status`
  - 记录 `run.status.updated` 事件。
- `listReceivedWaggleEvents()`
  - 返回内存事件副本。

Dev API：`apps/api/src/modules/dev/routes.ts`

- `GET /dev/api/v1/product-integration/honeydo`
  - 返回 ProductIntegration path、AgentPackage paths、CAP schema version 和 Waggle manifest target。
- `GET /dev/api/v1/agent-packages`
  - 返回 `honeydo.*` AgentPackage 列表和 package path。
- `GET /dev/api/v1/tools`
  - 返回 CAP tool aliases 与内部 provider tool names。
- `GET /dev/api/v1/runs`
  - 返回 Waggle callback 收到的事件。
- `GET /dev/api/v1/action-plans/:planId/trace`
  - 返回 plan，prompt/toolCalls 固定 redacted。

## 6. Shared packages 当前实现

### 6.1 `packages/shared`

文件：`packages/shared/src/index.ts`

当前集中定义：

- Todo：`TodoItem`、`TodoStatus`、`TodoPriority`、`TodoCreatedVia`。
- Candidate / dedupe：`TodoCandidate`、`CandidateStatus`、`DuplicateMatch`。
- Agent Action：`AgentActionType`、`CreateTodoPayload`、`AgentActionPayload`、`AgentAction`。
- ActionPlan：`AgentActionPlanStatus`、`AgentActionPlan`、`CreateActionPlanInput`。
- Chat：`ChatMode`、`ChatRole`、`MessageType`、`ChatSession`、`ChatMessage`。
- Docs：`MarkdownDocumentSourceType`、`MarkdownDocument`。
- Council/settings：`AdvisorSkill`、`PriorityConfig`、`TypeConfig`。
- Product boundary：`HONEYDO_PRODUCT_POSITIONING`。

### 6.2 `packages/api-client`

- `ApiClientError`
- `ApiClientOptions`
- `apiClient<T>(path, options)`

当前只是 fetch wrapper，未在 Web feature API 中实际使用。

### 6.3 `packages/policy-contracts`

- `PermissionDecision`
- `HoneydoAgentPackageId`
- `RunPermissionBoundaryClaims`
- `ToolPermissionRule`
- `HONEYDO_AGENT_DENIED_TOOL_PATTERNS`

说明：policy engine 本身不在 Honeydo 仓库实现；此包只是 Honeydo 侧命名和红线 contract。

### 6.4 `packages/db`

`packages/db/prisma/schema.prisma` 定义 PostgreSQL schema boundary：

- `TodoItem`
- `MarkdownDocument`
- `DocumentTodoLink`
- `ChatSession`
- `ChatMessage`
- `AgentActionPlan`
- `AgentAction`
- `AgentRun`
- `DedupeMatch`
- `AdvisorSkill`
- `PriorityConfig`
- `TypeConfig`
- `AgentBehaviorConfig`
- `AuditLog`

当前 API 已接入 Prisma 7 Client 与 PostgreSQL adapter；`packages/db/prisma/schema.prisma` 和 `packages/db/prisma/migrations` 是运行态持久化边界。测试仍可使用 InMemory fixture；file-backed runtime 已移除。

### 6.5 `packages/repositories`

当前是 V0.3 Milestone 1 的 Repository interface boundary，定义 Todo、Doc、Chat、ActionPlan、AgentRun、Dedupe、Settings、Audit 和 Idempotency repository contracts。

当前限制：Repository interface package 仍是边界约束；运行态先通过 Prisma-backed `HoneydoProductStore` 适配现有 API。后续仍需把 routes/domain 从 Map adapter 进一步迁移到 `RepositoryBundle`。

### 6.6 `packages/ui-contracts`

当前只有 `cards/README.md`，说明 Agent chat cards 家族：

- `understanding`
- `candidate_todo`
- `duplicate_check`
- `action_plan`
- `execution_result`
- `doc_preview`
- `skill_response`

## 7. Honeydo ProductIntegration / AgentPackage 当前实现

新 CAP v0.2 路径：

- `agent/product-integrations/honeydo/product-integration.yaml`
- `agent/product-integrations/honeydo/tools.yaml`
- `agent/packages/honeydo.todo-manager/*`
- `agent/packages/honeydo.decision-council/*`
- `agent/packages/honeydo.docs-assistant/*`
- `agent/packages/honeydo.chat-assistant/*`

`agent/honeydo-agent` 目录承载共享 card schemas；AgentPackage 接入应使用 `productIntegrationId + agentPackageId + packageRef`。

当前 CAP 声明：

- ProductIntegration：`productId: honeydo`。
- AgentPackages：`honeydo.todo-manager`、`honeydo.decision-council`、`honeydo.docs-assistant`、`honeydo.chat-assistant`。
- runtime target：Waggle，built-in tools disabled。
- CAP v0.2 source uses the standard authoring format (`schema: cap.v0.2`, structured `entrypoint`, `tools.uses`, `policy.ref`, `evals.ref`, model/runtime context split) and can be projected to Waggle through `projection.waggle` metadata.

当前限制：Agent route 已能通过 `WaggleHarnessAdapter` 创建本地 AgentRun，并可在 `HONEYDO_WAGGLE_CREATE_RUN=true` 时调用 Waggle 创建远端 run；AgentPackage 的真实执行仍依赖外部 Waggle control plane、tool proxy 与 callbacks。

## 8. Waggle 集成边界

文件：

- `apps/api/src/agent-harness/waggle/waggle-run-gateway.ts`
- `apps/api/src/integrations/waggle.client.ts`
- `apps/api/src/agent-harness/honeydo-waggle-surface.ts`
- `apps/api/src/waggle-provider/routes.ts`
- `agent/product-integrations/honeydo/provider.bundle.yaml`

类型：

- `WaggleRunRequest`
- `WaggleRunStartResult`
- `WaggleRunStatus`
- `SdkWaggleRunGateway`
- `HttpWaggleRunGateway`
- `createDefaultWaggleRunGateway`
- `WaggleClient`（HTTP fallback）

方法：

- `SdkWaggleRunGateway.createRun(input)`
  - 使用 `@crewbeelab/waggle-sdk/client` 的 `projects.upsert()`、`projects.getSession()` / `projects.createSession()`、`runs.createForSession()`、`runs.execute()` 与 `runs.events()`。
  - 按 Waggle Project/session-bound 语义传入 `project.external.provider=honeydo`、`tenantRef=workspaceId`、`agentPackageId`、可选 package-scoped `agentId`、可选 run-scoped `modelRequest`、stream 和 idempotency key。
  - `providerRequest` 不再使用 `honeydo.*` wildcard；required capability 来自 AgentPackage `providerRequirements`，RunProviderRequest 只请求 optional capability。
  - `modelRequest` 可由 `HONEYDO_WAGGLE_MODEL_*` 环境变量生成；inline key 只以 `persist:false` 形式用于本次 run。
- `registerWaggleProviderRoutes(app, productStore)`
  - 提供 Waggle HTTP Provider Protocol endpoint：`health`、`capabilities.resolve`、`tools.invoke`、`contexts.fetch`、`callbacks.deliver`、`confirmations.describe`。
  - `tools.invoke` 映射到现有 `/internal/agent-tools/v1/*`，因此仍经过 Honeydo 内部 Tool Provider auth、idempotency、audit 与 AgentRun tool-call 记录。
  - `capabilities.resolve` 按 AgentPackage 最小 surface 返回 capability subset，并拒绝 undeclared RunProviderRequest。
- `HttpWaggleRunGateway.createRun(input)`
  - fallback 到旧 HTTP 协议：有 service token 时 POST `${baseUrl}/waggle/v1/sessions/{sessionId}/runs`；没有 token 时显式失败，不伪造远端 run。
- `getRun(runId)`
- `cancelRun(runId)`
- private `request<T>(path, init)`
  - 没有 service token 时抛错。

默认配置：

- SDK base URL：`WAGGLE_URL ?? WAGGLE_BASE_URL ?? "http://127.0.0.1:8787"`
- SDK token：`WAGGLE_TOKEN ?? WAGGLE_SERVICE_TOKEN`；缺省使用 SDK `auth: none`。
- Gateway 选择：默认 SDK-first；`HONEYDO_WAGGLE_GATEWAY=http` 可强制 HTTP fallback。
- 远端 run 创建开关：`HONEYDO_WAGGLE_CREATE_RUN=true`。
- Provider Server：`/waggle-provider/v1/*`；非本地部署应设置 `HONEYDO_WAGGLE_PROVIDER_TOKEN`。
- Model request：`HONEYDO_WAGGLE_MODEL_PROVIDER_ID` + `HONEYDO_WAGGLE_MODEL_ID` 启用；credential 来源优先级为 secretRef、envRef、inline env key（persist=false）。

当前限制：普通本地开发默认不创建远端 run；只有开启 `HONEYDO_WAGGLE_CREATE_RUN=true` 时才调用外部 Waggle。Honeydo 已提供 Provider Protocol server，但 RunProviderSurface / RunModelSurface 的最终解析、签发、过期和 Tool Proxy 强制执行仍由外部 Waggle Control Plane 完成。Waggle 仍不写 Honeydo 业务库，业务写入必须通过 ActionPlan / Product Tool Provider / 用户确认闭环。

## 9. Worker 当前实现

文件：`apps/worker/src/main.ts`

- `HONEYDO_WORKER_QUEUE_NAMES`
  - `embedding.generate`
  - `dedupe.batch_check`
  - `doc.summarize`
  - `chat.to_markdown`
  - `agent_event.retry`
  - `audit.archive`
  - `object_export`
- `HoneydoWorkerQueueName`
- `listPlannedQueues()`
- 非 test 环境打印 `Honeydo worker scaffold ready`。

当前限制：没有 Redis、BullMQ、数据库、消费者或 job handler。

## 10. 部署与基础设施当前实现

- `infra/charts/honeydo/values.yaml`
  - 声明单一 `honeydo` application image、外部 Waggle、Postgres、Redis、MinIO、Caddy、安全开关。
  - 当前没有完整 template 实现。
- `infra/charts/honeydo/README.md`
  - 明确这是 K3s/Helm skeleton，Waggle 不在这里实现。
- `infra/caddy/Caddyfile`
  - `/internal/*` 返回 404。
  - `/api/v1/*`、`/dev/api/v1/*` 和其他用户路由均反代到单一 Honeydo app。
- `infra/k3s/README.md`
  - K3s + Helm private deployment baseline notes。

## 11. 测试当前实现

当前 `npm run test` 覆盖：

- `apps/api/src/domain/action-plan.service.test.ts`
  - 验证 pending ActionPlan 不写 Todo。
  - 验证确认后创建 Todo 且 ActionPlan executed。
- `apps/api/src/modules/settings/settings-state.test.ts`
  - 验证 priorities 默认顺序。
  - 验证 `writeConfirmationRequired` 永远为 true。
  - 验证 dedupe threshold 下限为 0.6。
  - 验证 type 删除时 in-use / not-found 分支。
- `apps/api/src/shared/errors.test.ts`
  - 验证 `apiError()` 基本结构和 retryable/details。

当前没有 Web component tests、API integration tests、数据库迁移测试、Waggle contract tests 或 e2e tests。

## 12. 当前关键差距

以下是当前实现与目标产品边界之间的事实差距，不代表本文件已要求实现：

1. Web 已开始通过 feature adapter 贯通真实 API；Agent 候选编辑、重复处理决策、Docs 高级搜索/导出和 Developer Mode 诊断入口仍是 scaffold / mock。
2. ProductStore 已默认接入 Prisma/PostgreSQL，但 routes/domain 仍通过 adapter 而非 RepositoryBundle 直接工作。
3. Agent route 已能在开关开启时通过 `@crewbeelab/waggle-sdk` 创建远端 Waggle run；但回流执行仍依赖外部 Waggle callbacks，ProductIntegration / AgentPackages 的真实运行不在本仓库内完成。
4. Dedupe 只有标题完全一致规则，没有 embedding/vector similarity。
5. Worker 只有队列名称，没有异步任务系统。
6. Internal Agent Tool guard 只有 token、agentId 和内存 idempotency；没有真实 RunPermissionBoundary 校验。
7. ActionPlan executor 只支持 `create_todo`。
8. Helm chart 只有 values/README，未形成完整 Kubernetes 资源模板。
