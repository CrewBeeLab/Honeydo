# Honeydo User Manual

Honeydo is a single-user Agent Todo management Web application. It helps turn scattered input into actionable Todos, uses Agent assistance for drafting and dedupe, supports advisory Council conversations, and stores useful context as Markdown Docs.

Product promise: **把事情变成要做、能做、会完成的事。**

## 1. Main navigation

Honeydo's ordinary user navigation is intentionally small:

```text
Todos / Agent / Council / Docs
```

`Settings` is a secondary configuration entry. Developer-only or harness-related surfaces are not part of the ordinary navigation.

## 2. Todos

Use **Todos** as the source of truth for work items.

Typical actions:

1. Create a Todo with a clear title and optional description.
2. Assign priority and type when useful.
3. Search and filter existing Todos before adding duplicates.
4. Open a Todo detail view to inspect or update its fields.
5. Link relevant Docs to preserve context.

Recommended Todo style:

- Use action-oriented titles.
- Keep descriptions factual and concrete.
- Use priority for urgency and importance, not for category.
- Archive completed or obsolete items instead of reusing them for unrelated work.

## 3. Agent

Use **Agent** when you want Honeydo to understand messy input and propose structured work.

The Agent can:

- Clarify intent from natural language.
- Build candidate Todos.
- Check for possible duplicates.
- Draft an ActionPlan for writes.
- Show execution results after confirmation.

Important safety rule:

> Agent writes must go through an ActionPlan and explicit user confirmation. The Agent does not directly mutate Todos.

Typical Agent workflow:

1. Describe the work or paste rough notes into Agent chat.
2. Review the Agent's understanding and candidate Todo cards.
3. Check duplicate warnings.
4. Review the proposed ActionPlan.
5. Confirm only if the planned write is correct.
6. Check the execution result and the created or updated Todo.

If the proposal is wrong, revise the prompt or ask the Agent to adjust the plan instead of confirming.

## 4. Council

Use **Council** for advisory thinking, not direct Todo mutation.

Council can help with:

- Product, engineering or planning trade-offs.
- Decision notes.
- Reviewing a situation from a selected skill perspective.
- Drafting Markdown context for Docs.

Important safety rule:

> Council may advise and draft notes, but it must not directly modify Todos.

If Council output implies follow-up work, create or confirm the related Todo through the normal Todo or Agent flow.

## 5. Docs

Use **Docs** for Markdown context that should outlive a chat message.

Docs are useful for:

- Decision notes.
- Meeting or chat summaries.
- Design notes.
- Background context for linked Todos.

Typical Docs workflow:

1. Create or draft a Markdown document.
2. Edit title and body until the context is clear.
3. Link relevant Todos.
4. Use the linked Todo list to navigate between work and context.

## 6. Settings

Use **Settings** for configuration such as priorities, types, Agent behavior and Council skills.

Guidelines:

- Keep taxonomy small and stable.
- Do not disable confirmation semantics for Agent writes.
- Treat Developer Mode and internal integration values as operational settings, not ordinary user workflow.

## 7. Waggle integration boundary

Waggle is an external Agent Harness / control plane. Honeydo integrates with Waggle through SDK/Gateway/Provider Protocol boundaries.

Operational implications:

- Honeydo owns Todos, Docs, settings and business database writes.
- Waggle runs external Agent workflows when configured, including the PI/OpenCode-style run loop, product-visible streaming events and tool execution through Waggle Tool Proxy.
- Waggle must not directly write Honeydo business data.
- Remote Waggle run creation is opt-in through environment configuration.
- Session lifecycle uses product-facing Archive Session semantics; close-session terminology is a deprecated Waggle compatibility detail and should not appear in Honeydo UI.

For deployment and environment variables, see [Operations Manual](./operations-manual.md).
