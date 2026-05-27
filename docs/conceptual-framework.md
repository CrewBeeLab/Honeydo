# PlanBee Conceptual Framework

Version: v0.1 conceptual baseline  
Scope: product concepts, responsibility boundaries, naming, and architecture taxonomy.

This document defines the conceptual core of PlanBee. It does not add product features or override the PRD; it reduces entropy by making the names, surfaces, agents and contracts point to their essential responsibilities.

## 1. First principle

PlanBee exists to transform ambiguous intention into safe, traceable action.

The irreducible loop is:

```text
scattered input
  -> clarified candidate
  -> duplicate-aware proposal
  -> confirmed ActionPlan
  -> deterministic product write
  -> preserved context and trace
```

Everything else is either a supporting surface, a safety boundary, or implementation machinery. If a concept does not strengthen this loop, it should stay hidden, be merged into an existing concept, or be deleted.

## 2. Classification taxonomy

| Layer | Essential question | PlanBee concepts | Rule |
| --- | --- | --- | --- |
| User surface | Where does the user act? | `Todos`, `Agent`, `Council`, `Docs`; weak `Settings` | Small ordinary surface; no debug or intermediate-state pages. |
| Domain object | What persists as product truth? | `TodoItem`, `MarkdownDocument`, `ChatSession`, `ChatMessage`, `AgentActionPlan`, `AgentRun`, settings configs | Backend-owned; typed; auditable. |
| Ephemeral product state | What helps the user decide but is not a first-class destination? | `TodoCandidate`, `DuplicateMatch`, confirmation/review/result cards | Lives inside Agent/Council flows, not primary navigation. |
| Safety gate | What prevents unsafe mutation? | dedupe, risk labels, confirmation, second confirmation, ActionPlan state machine | Writes become real only through confirmed backend execution. |
| Capability boundary | What may an agent ask the product to do? | Internal Agent Tool API, capability levels, policies | Capability-oriented tools, not CRUD shortcuts. |
| Runtime boundary | Who runs the agent loop? | external BeeLoop Harness, ProductIntegration, AgentPackages | BeeLoop runs agents; PlanBee owns product data and writes. |
| Developer surface | What explains or diagnoses machinery? | Developer Mode, traces, package/tool status | Gated through Settings; never ordinary navigation. |

## 3. Canonical concept definitions

| Concept | Essential definition | Non-definition / red line |
| --- | --- | --- |
| PlanBee | Agent-native workbench for turning unclear intention into confirmed action and retained context. | Not a generic project-management suite, chatbot shell, or Agent debug console. |
| TodoItem | The smallest persisted unit of user-acknowledged action. | Not a Kanban card, long-form note, candidate, or agent thought. |
| TodoCandidate | A provisional action extracted from input for user review and dedupe. | Not persisted truth; not ordinary navigation. |
| DuplicateMatch | Evidence that a candidate may overlap existing work. | Not a write decision by itself. |
| Agent | The user-facing clarification and proposal surface. | Not an autonomous product owner; it cannot write without confirmation. |
| AgentActionPlan | A bounded, inspectable mutation proposal plus state machine. | Not a strategy document, hidden transaction, or permission bypass. |
| AgentAction | One proposed product mutation inside an ActionPlan. | Not executable until the enclosing ActionPlan is confirmed. |
| Council | Method-oriented decision assistance for reasoning and drafting notes. | Not a Todo writer, not a simulated authority/person, not an executor. |
| AdvisorSkill | A configurable reasoning lens used by Council. | Not an autonomous agent with write permissions. |
| Docs | Markdown context layer for summaries, decisions, ideas and action background. | Not a full knowledge base or second task system. |
| MarkdownDocument | Persisted context that can link to Todos. | Not a Todo substitute. |
| Settings | Weak configuration entry and Developer Mode gate. | Not a primary work destination. |
| Internal Agent Tool API | Capability boundary through which BeeLoop-hosted packages ask PlanBee for controlled product operations. | Not a public frontend API and not a CRUD/write bypass. |
| ProductIntegration | PlanBee-owned declaration of the product capability surface for BeeLoop. | Not runtime code. |
| AgentPackage | A single business capability packaged for BeeLoop execution. | Not a mode inside a monolithic agent. |
| BeeLoop | External Agent Harness that runs packages, tools, sandbox and traces. | Not the owner of PlanBee business data. |
| Worker | PlanBee-owned async job boundary for embeddings, dedupe, docs and audit jobs. | Not BeeLoop runtime. |

## 4. Subject responsibilities

| Subject | Owns | Must not own |
| --- | --- | --- |
| Human user | Intent, confirmation, final write consent, configuration. | Hidden execution state or agent policy internals. |
| PlanBee Web | Ordinary surfaces, cards, previews, confirmation UX. | Internal service tokens, direct internal tool calls, hidden prompts. |
| PlanBee Backend | Product data, domain rules, ActionPlan state, deterministic executor, API contracts. | BeeLoop run loop, model gateway, arbitrary shell/file/network tools. |
| BeeLoop | Agent run loop, package loading, sandbox, tool proxy, permission guard, traces. | PlanBee database writes or product ownership. |
| Todo Manager package | Search, extract, dedupe, and propose pending ActionPlans. | Direct Todo writes or confirmed execution. |
| Decision Council package | Reasoning, trade-off analysis, decision-note drafting. | Todo mutation or Todo ActionPlan creation. |
| Docs Assistant package | Markdown drafting and link suggestions. | Silent document saving without confirmation. |
| Chat Assistant package | Low-risk route-aware help and read/draft support. | Write proposals. |
| Worker | Async product jobs after backend-owned authorization. | Agent orchestration. |

## 5. Naming doctrine

Names are instruments, not essence. A name is good when it makes the correct boundary harder to violate.

Rules:

1. Name the stable responsibility, not the current implementation detail.
2. Prefer domain terms that reveal ownership: `ActionPlan`, `ProductStore`, `Internal Agent Tool`, `AdvisorSkill`, `MarkdownDocument`.
3. Avoid vague nouns such as `manager`, `processor`, `helper`, `common`, `data`, or `workflow` unless the domain role is genuinely that broad.
4. Avoid creating page names for intermediate states: candidates, duplicates, reviews, traces and packages are cards or Developer Mode details unless the PRD explicitly promotes them.
5. AgentPackage IDs should describe one capability: `planbee.todo-manager`, `planbee.decision-council`, `planbee.docs-assistant`, `planbee.chat-assistant`.
6. If a term can mean both product truth and UI appearance, split it: persisted object, card payload, route, and component should be named separately.
7. When renaming, preserve public routes, DTO shapes, status codes, ActionPlan semantics and policy red lines unless a separate behavior-change decision is made.

## 6. Surface-vs-essence guardrails

The product should not mistake appearance for essence:

- A card is a decision aid, not a new product module.
- A prompt is guidance, not authority over product data.
- A tool call is a capability request, not permission to mutate truth.
- A model response is draft material, not accepted state.
- A route is a contract, not an implementation layering excuse.
- A framework seam is justified only when it protects ownership, testability or safety.

The useful reading of “all forms are provisional” for this repository is practical: keep names and surfaces light enough to delete, but keep invariants hard enough that deletion or movement cannot corrupt product truth.

## 7. Design review questions

Before adding or renaming a concept, ask:

1. Which layer of the taxonomy does it belong to?
2. Is it persisted truth, ephemeral review state, capability boundary, runtime machinery, or developer diagnostics?
3. Who owns it and who must be forbidden from owning it?
4. Does it strengthen the core loop from scattered input to confirmed action?
5. Could it be a card, field, config, or doc section instead of a new module/page?
6. Which existing guard should fail if this boundary is violated?

If these questions cannot be answered crisply, the concept is not ready to become architecture.
