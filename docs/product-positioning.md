# Honeydo Product Positioning

Version: v0.4 positioning baseline

Concept taxonomy and naming doctrine: [`docs/conceptual-framework.md`](./conceptual-framework.md).

## One-line positioning

Honeydo is an Agent-native Todo and decision-assistance workbench.

It turns scattered input into confirmable, deduplicated, traceable action items and preserves important conversations as Markdown documents.

## Conceptual essence

Honeydo is a controlled action-clarification system: it turns unclear intention into reviewed candidates, duplicate-aware proposals, user-confirmed ActionPlans, deterministic backend writes, and preserved context.

Names and UI forms are treated as instruments. Candidates, duplicate reviews, confirmation states, traces and package details exist to support the action loop; they must not harden into ordinary product destinations unless the PRD deliberately changes the product boundary.

## User-facing expression

把事情变成要做、能做、会完成的事。

## Implementation compatibility note

The product-facing brand is **Honeydo**. During the rename window, internal compatibility identifiers may still use the legacy `planbee` namespace: npm package scope `@planbee/*`, CAP ids such as `planbee.todo-manager`, environment variables like `PLANBEE_AGENT_TOOL_TOKEN`, chart paths, and default local database names. These are protocol/compatibility ids, not user-facing product positioning.

## Product category

- Agent Todo Workbench
- AI-native Action Management Workspace
- Agent-assisted Personal Operating Workbench

## Product information architecture

The ordinary product surface is intentionally small:

```text
Todos -> Agent -> Council -> Docs
```

`Settings` is a weak entry at the bottom of the shell. Dashboard, Candidates, Reviews, Harness, Packages, Tool Registry, Run Trace, and Ideas are not ordinary-user primary navigation items.

## What Honeydo is

1. A Todo workbench centered on action items.
2. An Agent collaboration interface for understanding natural language and proposing Todo operations.
3. A trusted execution system where writes require user confirmation.
4. A semantic deduplication system that keeps the Todo database clean.
5. A Decision Council for method-oriented decision assistance.
6. A Markdown document layer for decision notes, summaries, and action context.
7. A quiet professional workbench with low-noise UI.

## What Honeydo is not

1. Not a generic checklist app.
2. Not an AI chatbot without product data.
3. Not Jira, Linear, Trello, Notion, Kanban, Gantt, or a heavy project-management system.
4. Not an Agent workflow/debug console for ordinary users.
5. Not a role-playing celebrity chat product.
6. Not an autonomous Agent that decides and writes data without the user.

## Non-negotiable product rules

1. Default route is `/todos`.
2. Ordinary navigation contains only `Todos`, `Agent`, `Council`, `Docs`, with `Settings` as a weak entry.
3. Candidate, duplicate review, confirmation, and execution result states live inside Agent chat cards, not separate ordinary pages.
4. Agent write operations must create an ActionPlan and wait for explicit user confirmation.
5. Delete, merge, overwrite, and archive require clear risk display; delete/merge/overwrite require second confirmation.
6. New Todo creation must run dedupe before final write.
7. Council may draft Markdown and provide recommendations, but it must not directly create, update, archive, delete, or merge Todos.
8. Docs are action context, not a full knowledge-base product.
9. Ideas are lightweight: Idea Note or `kind/type=idea`; no first-class Ideas navigation in the ordinary product shell.
10. Harness/Packages/Tools/Run Trace belong behind Settings Developer Mode only.

## Core loop

```text
Scattered input
  -> Agent understanding and decomposition
  -> User confirmation and dedupe
  -> Clear Todos
  -> Decision assistance
  -> Markdown document preservation
  -> Traceable action system
```

All engineering decisions should be checked against this loop.
