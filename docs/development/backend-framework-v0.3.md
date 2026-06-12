# Honeydo 后端框架设计与技术栈选型 V0.3

> 版本：V0.3
> 生成日期：2026-05-16
> 定位：基于当前 Honeydo 实现框架的下一步后端迭代方案
> 范围：Honeydo 产品仓库、Waggle Agent Harness 集成、私有化部署、2B 私有化交付
> 原则：一套架构从自用、MVP 到成熟私有化部署均成立；不拆成“单机 MVP / 成熟部署”两套方案。

## 0. 最终结论

当前实现是 `React/Vite Web + Fastify API + Prisma/PostgreSQL-backed ProductStore + ActionPlan 门禁 + Internal Agent Tool API scaffold + @crewbeelab/waggle-sdk-first RunGateway + Waggle callback scaffold + Worker scaffold`。

V0.3 目标是 `React/Vite Web + Fastify API + PostgreSQL Repository + 持久化 ActionPlan/Chat/AgentRun/Audit + Waggle 真实 Agent 主链 + Honeydo ProductIntegration + 多 CAP v0.2 AgentPackage + Internal Agent Tool API 唯一能力边界 + Redis/BullMQ Worker + pgvector 语义查重 + K3s/Helm 私有化部署`。

一句话架构：**Honeydo Backend 是业务系统与数据主权边界；Waggle 是独立 Agent Harness 控制平面；Honeydo 通过 ProductIntegration 暴露受控 Product Tool Provider，并以多个单能力 AgentPackage 运行在 Waggle 上；Agent 只能通过 Honeydo Internal Agent Tool API 创建待确认 ActionPlan，最终写库永远由 Honeydo Backend 的确定性 Executor 完成。**

## 1. 当前实现事实与误解边界

| 当前能力 | 当前事实 | V0.3 判断 |
| --- | --- | --- |
| Monorepo | Web / API / Worker 已在同一 Honeydo 仓库内 | 保留 |
| Web | React + Vite + TypeScript | 保留 |
| API | Fastify API，路由按 Todos / Docs / Agent / Council / Settings / Internal Tools 拆分 | 保留并强化 |
| Store | `HoneydoProductStore` 当前默认由 Prisma/PostgreSQL 适配，保留显式 dev/test stub | 进一步迁移为 RepositoryBundle |
| ActionPlan | 已有 pending confirmation 门禁；pending 不写 Todo，confirm 后执行 | 扩展为全 CRUD 与文档关联统一门禁 |
| Dedupe | 当前是标题 exact match | 升级为 PostgreSQL FTS + pgvector + 规则打分 |
| Waggle | `@crewbeelab/waggle-sdk` RunGateway 已接入，callback 仍是 scaffold，远端 run 创建由 `HONEYDO_WAGGLE_CREATE_RUN` 控制 | 接为 Agent / Council 主链 |
| Worker | 只声明 planned queues | 接 BullMQ 消费者 |
| Internal Agent Tool | 已有 token/agentId/idempotency guard | 升级为 RunPermissionBoundary + audit + DB 幂等 |
| Council | 当前返回建议文本，不写 Todo | 接 Waggle `honeydo.decision-council` AgentPackage，继续禁止 Todo 写入 |
| Docs | MarkdownDocument CRUD 与 Doc-Todo link 有基础 | 补齐生成、保存、关联闭环 |

禁止误写：当前默认运行态已接入 Prisma/PostgreSQL，但 routes/domain 仍通过 ProductStore adapter 工作；当前 Agent 主链可创建远端 Waggle run，但回流执行与生产级 callback/permission 校验仍待补齐；当前 Dedupe 不是语义查重；当前 Worker 没有真实异步任务系统；当前 Internal Agent Tool token scaffold 不是生产权限治理。

## 2. 目标与非目标

V0.3 目标：

1. 将 `HoneydoProductStore` 从内存 Map 替换为 PostgreSQL Repository。
2. 将 Waggle 接入 Agent / Council 主链。
3. 将 ActionPlan 扩展为所有高影响业务动作的统一门禁。
4. 将重复项识别升级为可解释语义查重。
5. 持久化 ChatMessage、AgentRun、ToolCall、ActionPlan、AuditLog。
6. 将 Internal Agent Tool API 固化为 Agent 唯一业务能力接口。
7. 将 Worker 升级为 Redis/BullMQ 消费者。
8. 将 Developer Mode trace/tool/package 状态隐藏于普通导航之外。
9. 将 K3s + Helm 固定为正式私有化部署基线。

非目标：Waggle 不成为 Honeydo 业务后端；Waggle 不托管 Web；Agent 不直连 DB、不调用前端 CRUD API；普通用户不暴露 Harness/Package/Tool Registry；不新增独立 Candidates/Reviews 页面；Council 不自动创建或修改 Todo；不拆复杂微服务，API 保持单后端应用，Worker 独立进程。

## 3. 技术栈最终选型

| 层 | V0.3 最终选型 | 说明 |
| --- | --- | --- |
| 语言 | TypeScript 6.0.x | 前端、后端、Agent Package schema 统一 |
| 运行时 | Node.js 24 LTS | 生产默认运行时 |
| 包管理 | pnpm 10 + Turborepo | 从 npm workspace 迁移的目标 |
| 前端 | React + Vite + TypeScript | 保持当前实现 |
| 后端框架 | Fastify v5 | BFF、REST、Internal Tool API、SSE |
| Schema | Zod 4 | DTO、tool、card、ActionPlan payload 校验 |
| ORM | Prisma ORM 7.x | migration、schema、type-safe CRUD；向量查询封装 `$queryRaw` |
| 数据库 | PostgreSQL 18.x | 业务数据唯一主库 |
| 向量扩展 | pgvector 0.8.2+ | Todo 语义查重、文档摘要 embedding |
| 队列 | Redis Open Source 8.x + BullMQ | 幂等 TTL、SSE fanout、异步任务 |
| 对象存储 | MinIO / S3-compatible | 附件、导出、后续文件资产 |
| API 文档 | OpenAPI 3.1 + Scalar/Swagger UI | 前端 API 与 Internal Tool API 契约 |
| 实时流 | SSE | Agent/Council 消息流和执行状态 |
| 认证 | HttpOnly session cookie + CSRF + OIDC adapter | 本地账户 + 企业 OIDC |
| Service Auth | mTLS 可选 + HMAC/JWT service token + RunPermissionBoundary | Waggle → Honeydo 双层鉴权 |
| 部署 | K3s + Helm | 单节点到多节点同一套 Chart |
| 反向代理 | Caddy | HTTPS、反代、内部路由封锁 |
| 可观测性 | OpenTelemetry + structured logs + audit logs | Trace API、Agent run、tool call、ActionPlan、DB 写入 |
| 测试 | Node test / Vitest + Testcontainers | Domain、Repository、API、tool、worker、integration |

Fastify 延续当前实现且避免 NestJS 重框架抽象；Prisma 延续 `packages/db/prisma/schema.prisma` 边界；PostgreSQL + pgvector 避免独立向量库扩大部署面；K3s + Helm 是正式部署基线，Compose 仅可作为本地开发辅助。

## 4. 总体架构与组件职责

```text
Browser -> Caddy/Ingress -> honeydo-web -> honeydo-api
honeydo-api -> Domain Services -> Repository Layer -> PostgreSQL + pgvector
honeydo-api -> Redis
honeydo-worker -> Redis / Repository / MinIO
honeydo-api -> Waggle Control Plane -> Sandbox Runner -> PI Adapter -> Waggle Tool Proxy -> Honeydo Internal Agent Tool API -> Domain
Waggle -> /internal/waggle-callbacks/v1 -> honeydo-api -> SSE -> Browser
```

| 组件 | 职责 | 不负责 |
| --- | --- | --- |
| honeydo-web | Todos/Agent/Council/Docs/Settings UI | 不访问 Waggle/Internal Tools |
| honeydo-api | 前端 API、Agent BFF、Internal Tool API、ActionPlan 执行、审计 | 不运行 Agent loop |
| honeydo-worker | embedding、dedupe batch、doc summary、event retry、audit archive | 不承载 HTTP API |
| PostgreSQL | 业务数据唯一主库 | 不给 Agent 直连 |
| Redis | 队列、幂等、短期缓存、事件 fanout | 不作为业务主库 |
| MinIO | 附件/导出/资产 | 不存业务核心状态 |
| Waggle | Agent run loop、runtime、tool proxy、permission、sandbox、trace | 不存 Honeydo 业务数据 |
| Honeydo ProductIntegration / AgentPackages | product boundary、prompt、tools、policies、cards、evals | 不拥有 DB、配置、前端或后端代码 |

## 5. 仓库与分层边界

Honeydo repo 持有业务代码、业务 API、DB schema、ProductIntegration 与 CAP v0.2 AgentPackages；Waggle repo 持有通用 Agent Harness、runtime、sandbox、tool proxy、permission system。Waggle 不反向依赖 Honeydo 源码，只依赖编译后的 Waggle v0.7 JSON manifest 与 Internal Tool contract。

V0.3 目标包结构包含：`packages/contracts`、`packages/repositories`、`packages/domain`、`packages/test-utils`。当前已先落地 `packages/repositories` 作为 Milestone 1 的接口边界；生产/开发默认目标为 `PrismaRepositoryBundle`，测试默认目标为 `InMemoryRepositoryBundle`，特殊 dev stub 必须显式开启。

## 6. 数据模型基线

核心实体：User、Workspace、WorkspaceMember、Session、TodoItem、MarkdownDocument、DocumentTodoLink、ChatSession、ChatMessage、AgentRun、AgentRunEvent、AgentToolCall、AgentActionPlan、AgentAction、DedupeMatch、AdvisorSkill、PriorityConfig、TypeConfig、AgentBehaviorConfig、IdempotencyKey、AuditLog、EmbeddingJob、ObjectAsset。

关键规则：Todo 删除默认映射为 archive；Agent 创建 Todo 必须保留 sourceRawText 或 sourceSessionId；Chat cards 必须持久化在 ChatMessage payload；ActionPlan/AgentAction 必须包含幂等键；AuditLog 覆盖登录、CRUD、Agent run、tool call、ActionPlan、settings、dedupe、doc generation、service auth failure、cross-workspace denial。

## 7. API 边界

| 命名空间 | 调用方 | 公网入口 | 鉴权 | 作用 |
| --- | --- | ---: | --- | --- |
| `/api/v1/*` | Honeydo Web | 是 | user session + CSRF | 前端业务 API |
| `/api/v1/agent/*` | Honeydo Web | 是 | user session + CSRF | Agent/Council BFF、ActionPlan、SSE |
| `/internal/agent-tools/v1/*` | Waggle Tool Proxy | 否 | service token + RunPermissionBoundary | Agent 业务工具 API |
| `/internal/waggle-callbacks/v1/*` | Waggle Control Plane | 否 | signed callback | run event callback |
| `/dev/api/v1/*` | Developer Mode | 受限 | user session + developer flag | trace、tools、package 状态 |

硬规则：Browser 不能访问 `/internal/*`；Waggle 不能访问前端 CRUD API；Waggle/Agent 不能访问 Honeydo DB、Web、源码、`.env`、配置文件或 prompt package 文件。

## 8. Frontend API 目标

Todos 增加 `POST /api/v1/todos/{todoId}/link-doc` 与对应 unlink；Agent/Council `POST /messages` 在 V0.3 必须持久化 user ChatMessage、创建 AgentRun、调用 Waggle，并通过 SSE 推送后续事件；Docs 使用 `from-chat/draft` → doc preview card → 用户编辑 → `from-chat/save`；Settings 继续保持 Agent 可读 taxonomy、不可改 settings、`writeConfirmationRequired` 永远不可关闭、`dedupeThreshold` 默认 0.82 且最低 0.60。

## 9. Internal Agent Tool API

允许工具：`todos.search`、`todos.get`、`settings.get_taxonomy`、`todos.build_candidate`、`dedupe.check`、`action_plans.create`、`docs.draft_from_chat`、`docs.draft_decision_note`、`docs.propose_link_todos`。

永久不提供：`todos.create/update/delete/complete/archive`、`docs.save`、`settings.update`、`agent_package.update`、`harness.update`、`database.query`、`redis.query`、`object_store.write_raw`、`shell.exec`、`fs.read/write`、`http.fetch_any`、`action_plans.execute_confirmed`。

校验顺序：service token / mTLS identity → HMAC/JWT signature → RunPermissionBoundary → `agentPackageId in honeydo.* allowlist` → package policy → workspace scope → actor scope → tool allowlist → input schema → idempotency key → audit start → execution → audit finish。

## 10. ActionPlan 机制

状态机：`pending_confirmation -> cancelled | expired | confirmed -> executing -> executed | failed`，`failed` 可 revise 回 `pending_confirmation`。

V0.3 action type：`create_todo`、`update_todo`、`complete_todo`、`archive_todo`、`delete_todo`、`merge_todos`、`link_doc`、`unlink_doc`、`create_doc`、`update_doc`。

风险策略：low（create_todo、complete_todo、link_doc）一次确认；medium（update_todo、create_doc、archive_todo）一次确认并展示影响字段；high（delete_todo、merge_todos、batch update）二次确认并展示完整 diff。每个 AgentAction 必须有唯一 idempotencyKey；confirm API 必须在 DB transaction 内检查状态；执行结果必须写 `execution_result` ChatMessage card。

## 11. Waggle / PI / Sandbox

Agent/Council 主链：Web message → API 保存 ChatMessage → API 创建 AgentRun → API 调 Waggle `/waggle/v1/sessions/{sessionId}/runs` 并传 `productIntegrationId + agentPackageId + packageRef` → sandbox runner 执行 PI runtime → tool proxy 调 Internal Tool API → callbacks 回 Honeydo → 持久化 events/cards/tool calls → SSE 推送 → 用户确认 ActionPlan → Backend Executor 写 Todo/Doc。

PI 必须禁用内置工具：`noTools: "all"`，只挂载 Honeydo safe tools；禁止 DefaultResourceLoader 自动扫描 `.pi/extensions`、`.pi/skills`、`.agents/skills`、`.pi/prompts`、`AGENTS.md`、`~/.pi/agent/auth.json`、`~/.pi/agent/models.json`。Honeydo ProductIntegration 与 AgentPackage 必须签名校验并只读挂载。

Per-run sandbox 禁止访问 PostgreSQL、Redis、MinIO admin、Kubernetes API、Docker socket、公网任意地址、cloud metadata endpoint、Honeydo 源码 volume、`.env` / Secret 文件；仅允许访问 Waggle control-plane/model-gateway 与 Honeydo Internal Tool API。

## 12. Honeydo ProductIntegration and AgentPackages

`agent/product-integrations/honeydo` 定义 ProductIntegration 与 Product Tool Provider；`agent/packages/honeydo.todo-manager`、`honeydo.decision-council`、`honeydo.docs-assistant`、`honeydo.chat-assistant` 分别定义单一业务能力。Todo Manager 可查 Todo、读 taxonomy、build candidate、dedupe、create pending ActionPlan、draft doc；Decision Council 只允许 draft Decision Note；Docs Assistant 允许 draft/propose link；Chat Assistant 仅 read/draft。红线：不能直接写 Todo/Doc，不能修改 package/prompt/tool/policy，不能调用 manifest 外 tool，不能从 prompt 推断权限，不能静默删除/合并/覆盖，不确定目标时必须 ask user。

## 13. Dedupe 与 Worker

Dedupe 从 exact title match 升级为 Normalize → PostgreSQL FTS 初筛 + pgvector similarity → rule scoring → Agent duplicate judgement → reason builder → DuplicateInlineCard。当前 scaffold 的 rule scoring 与代码保持一致：`max(titleScore, title/context/object fallback, weighted)`，其中 weighted 使用 0.35 title + 0.20 context + 0.15 object + 0.10 delivery + 0.10 dueAt + 0.10 type/priority + 0.05 source + 0.05 link；生产级 pgvector/FTS 只负责召回相似候选，不得直接决定重复或绕过 Agent 判断、reason builder 和确认流程。

向量查重结果只能作为 Agent 的参考证据：当 pgvector / FTS 召回高相似 Todo 后，必须交给 HoneydoAgent 综合标题、对象、交付物、时间、来源上下文和用户意图作最终判断。Agent 判断重复时，向用户说明重复项并引导迭代已有 Todo、放弃本次添加、仍然创建或编辑候选；Agent 判断不重复时，候选才进入待确认创建 ActionPlan；Agent 判断不确定时，必须展示 DuplicateInlineCard 让用户裁决。查重失败时 Agent 不得默认继续写入。

Worker 队列：`embedding.generate`、`dedupe.batch_check`、`doc.summarize`、`chat.to_markdown`、`agent_event.retry`、`audit.archive`、`object_export`。Worker 使用同一 RepositoryBundle，不接受公网请求，所有任务带 workspaceId，必须幂等，失败写 job error/audit，不执行未确认 ActionPlan 写入。

## 14. 安全、观测与部署

用户认证：HttpOnly Secure SameSite session cookie、PostgreSQL session table、CSRF、OIDC adapter、本地 admin bootstrap。Service auth：Waggle → Internal Tools 使用 service token 或 mTLS + signed request + run-scoped RunPermissionBoundary；callbacks 使用 signed callback + run/workspace/session validation。

OpenTelemetry spans：`http.request`、`honeydo.domain.todo.create`、`honeydo.domain.action_plan.confirm`、`honeydo.repository.query`、`honeydo.agent_run.create`、`waggle.run.create`、`waggle.callback.receive`、`agent_tool.call`、`dedupe.check`、`worker.job`。日志必须结构化，不记录 secret/token/session cookie/完整 prompt 密钥。

正式部署：K3s + Helm + Caddy；workloads 包含 honeydo-web/api/worker、waggle-control-plane、waggle-runner Job template、postgres、redis、minio、caddy、otel-collector、migration-job、seed-job。Ingress 必须阻断 `/internal/*`。

## 15. CI/CD 与质量门禁

目标 CI：`pnpm install --frozen-lockfile`、lint、typecheck、test、integration、build、prisma validate/migrate diff、contracts generate/check、agent package validate、agent policy test、helm lint、images build。

必须保留安全测试：pending ActionPlan 不写 Todo；confirm 才写；confirm 不能执行两次；Agent 不能调用前端 CRUD / denied tools / DB / Redis / MinIO admin / K8s API / shell/fs/network-any；Agent 不能修改 package/prompt/tool/policy；Settings 不能关闭 confirmation；cross-workspace denied；生产缺 internal token 启动失败；重复 idempotency key 409。

## 16. V0.3 研发实施顺序

1. Repository + PostgreSQL 接入：新建 Repository interfaces，实现 PrismaRepositoryBundle，migration 核心表，API 从 ProductStore 迁移，InMemory 降级 test fixture。
2. Chat / AgentRun / ActionPlan 持久化：保存消息、run、tool call、cards，刷新可恢复。
3. Waggle 主链接入：Agent/Council messages 调 Waggle，callbacks 持久化，SSE 推送，dev stub 需 `HONEYDO_DEV_AGENT_STUB=true`。
4. Internal Agent Tool API 生产化：RunPermissionBoundary、service identity、DB idempotency、audit、Zod schema、OpenAPI。
5. ActionPlan Executor 扩展：create/update/complete/archive/link/create_doc/merge 等均经确认。
6. 语义 Dedupe：embedding queue、vector column/HNSW、FTS、score、DuplicateInlineCard。
7. Worker 消费者：embedding、dedupe、doc summary、chat markdown、event retry、audit archive。
8. K3s/Helm 私有化交付：chart、migration/seed job、NetworkPolicy、Secrets、Caddy、backup/restore。

## 17. 关键验收标准

后端功能：用户可 CRUD Todo/Doc，Doc/Todo 双向关联，Agent 创建 pending ActionPlan，用户确认后 Backend Executor 写入，Council 只聊天和生成文档草稿，ChatMessage payload 可恢复卡片，Dedupe 可识别语义相似 Todo，Worker 可处理 embedding/doc summary。

安全：Agent 无法绕过 ActionPlan、无法访问 DB/Redis/MinIO/K8s/shell/fs/network-any、无法修改 prompt/tool/policy/package；Browser 无法访问 `/internal/*`；Waggle 无法访问 `/api/v1/todos` CRUD；Internal tool 必须有 RunPermissionBoundary；所有工具调用和写入动作有 AuditLog。

架构：Honeydo Backend 是业务数据唯一所有者；Waggle 不存 Honeydo 业务数据、不托管 Web；Honeydo AgentPackages 是 Waggle 上的单能力业务包；K3s/Helm 是正式交付基线；Docker Compose 不作为产品部署形态。

## 18. 最终收束

**Honeydo V0.3 是以 PostgreSQL 为业务数据主权中心，以 Fastify API 为唯一业务边界，以 ActionPlan 为所有 Agent 写入安全闸门，以 Waggle 为独立 Agent Harness，以 ProductIntegration + 多 AgentPackage 为业务 Agent 接入形态，以 Internal Agent Tool API 为 Agent 能力接口，以 K3s/Helm 为统一私有化部署基线的 Agent-native Todo Backend。**

它解决的不是“怎么让 Agent 更自由”，而是让 Agent 有足够能力帮助用户管理待办、辅助决策、沉淀文档，同时永远不能拥有数据库、配置、工具定义、源码、系统权限或最终写库权。
