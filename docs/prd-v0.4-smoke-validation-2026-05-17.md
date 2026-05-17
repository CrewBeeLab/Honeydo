# PlanBee PRD v0.4 Smoke Validation Report

Date: 2026-05-17

Purpose: validate the current PRD v0.4 MVP flow against the running local application and capture iteration inputs for the next code version.

## Environment

- Web: `http://127.0.0.1:3000`
- API: `http://127.0.0.1:4000`
- Browser opened: yes, via `Start-Process "http://127.0.0.1:3000"`
- Active listeners observed:
  - Web: `0.0.0.0:3000`, PID `38468`
  - API: `0.0.0.0:4000`, PID `29736`
- Note: `localhost` timed out in this shell session, while `127.0.0.1` responded normally. Use `127.0.0.1` for local validation until IPv6/localhost binding is clarified.

## Validation Scope

Validated core MVP modules from the PRD:

- App boot / Web availability
- Todos CRUD, filtering, completion, archive visibility
- Docs creation, update, chat-draft creation, from-chat creation, Todo linking/unlinking
- Deduplication API
- Agent read-only Todo query
- Agent write flow through ActionPlan confirmation
- Agent duplicate detection inline flow
- Council skills, session, message response, no-Todo-write boundary
- Settings priorities, types, Agent behavior invariants

This smoke run used real HTTP operations against the local API plus web/build verification. Browser was opened for the running Web app, but DOM-level browser automation was not available in this environment.

## Results Summary

| Area | Result | Evidence |
| --- | --- | --- |
| Web/API boot | Pass | API `/health` returned `ok`; Web root returned HTTP `200`. |
| Todos manual CRUD | Pass | Created Todo, patched title/priority/status, completed it, archived it, and confirmed it appears under `status=archived`. |
| Docs | Pass | Created manual doc, patched content, linked to Todo, verified Todo `linkedDocIds`, unlinked, generated draft, saved `decision_council` doc. |
| Agent read-only query | Pass | Chinese query `有哪些 P1 待办？` returned `todo_query_result`, no `actionPlanId`, and reply stated no ActionPlan/no DB write. |
| Agent write confirmation | Pass | Write-like message returned ActionPlan; confirming plan returned status `executed`; Todo query cache should refresh through existing frontend mutation invalidation. |
| Agent duplicate handling | Pass | Duplicate candidate returned `candidate_todo`, `duplicate_check`, and `action_plan`; duplicate candidate produced zero create actions for all-duplicate case. |
| Dedupe API | Pass | Existing Todo title returned `matches.length = 1`. |
| Council | Pass | Skills endpoint returned enabled Skill; session/message flow returned Skill response stating Council does not directly modify Todo. |
| Settings | Pass | Priorities/types loaded; Agent behavior clamps dedupe threshold to `0.6` and keeps `writeConfirmationRequired = true`; create/delete unused type worked. |
| Static verification | Pass | `npm run typecheck`, `npm run test`, and `npm run build` passed before this report. |

## Detailed Evidence

### Boot

Observed:

```json
{
  "health": {
    "api": "ok",
    "webStatus": 200
  }
}
```

### Todos

Operations executed:

1. `GET /api/v1/todos/`
2. `POST /api/v1/todos/`
3. `PATCH /api/v1/todos/{id}`
4. `POST /api/v1/todos/{id}/complete`
5. `POST /api/v1/todos/{id}/archive`
6. `GET /api/v1/todos/?status=archived`

Observed:

```json
{
  "createdId": "todo_38ea6144-89de-4942-9d29-7ce7205e05c8",
  "updatedPriority": "P1",
  "completedStatus": "done",
  "archivedStatus": "archived",
  "archivedVisible": true
}
```

PRD coverage:

- TODO-001 through TODO-011 core backend path covered.
- TODO-007 / TODO-008 archive behavior covered.
- TODO-010 status filtering covered.

### Docs and Todo Linking

Operations executed:

1. `POST /api/v1/docs/`
2. `PATCH /api/v1/docs/{id}`
3. `POST /api/v1/docs/{id}/link-todo`
4. `GET /api/v1/todos/{todoId}`
5. `DELETE /api/v1/docs/{id}/link-todo/{todoId}`
6. `POST /api/v1/docs/from-chat/draft`
7. `POST /api/v1/docs/from-chat`

Observed:

```json
{
  "patchedHasUpdated": true,
  "linkedCount": 1,
  "todoLinkedDocCount": 1,
  "unlinkedCount": 0,
  "draftSource": "agent_chat",
  "chatDocSource": "decision_council"
}
```

PRD coverage:

- DOC-001 through DOC-006 and DOC-009 through DOC-012 core API paths covered.
- Todo Detail display path still needs browser-level/manual visual validation.

### Agent Read-only Query

Unicode-safe validation used Node `fetch` with escaped Chinese input to avoid PowerShell codepage corruption.

Operation:

```http
POST /api/v1/agent/sessions/unicode/messages
```

Message:

```text
有哪些 P1 待办？
```

Observed:

```json
{
  "readCard": "todo_query_result",
  "readHasActionPlan": false,
  "readReply": "找到 1 条匹配的 Todo。这是只读查询，未生成 ActionPlan，也没有写入数据库。\n1. [P1][active] 完成 PlanBee v0.2 框架搭建 · 开发"
}
```

PRD coverage:

- AGT-005 and Agent read/write confirmation policy covered.
- Confirms read-only queries do not generate ActionPlan and do not write DB.

### Agent Write + Confirmation

Operations executed:

1. `POST /api/v1/agent/sessions/session_smoke/messages` with a write-like message.
2. Verified `actionPlanId` exists.
3. `POST /api/v1/agent/action-plans/{planId}/confirm`.

Observed:

```json
{
  "writeActionPlanId": "plan_f9a460aa-e659-48ef-9ead-1b0e4773ac05",
  "confirmedStatus": "executed"
}
```

PRD coverage:

- AGT-001 through AGT-003, AGT-015, AGT-016 backend path covered.
- The new frontend `ExecutionResultCard` is built successfully and wired to the confirm-success state; visual inspection remains recommended.

### Agent Duplicate Handling and Dedupe

Operations executed:

1. Created an English duplicate seed Todo.
2. `POST /api/v1/dedupe/check` with same title.
3. `POST /api/v1/agent/sessions/{id}/messages` with same title.

Observed:

```json
{
  "dedupeMatches": 1,
  "agentCards": ["understanding", "candidate_todo", "duplicate_check", "action_plan"],
  "agentDuplicateMatches": 1,
  "actionCount": 0
}
```

PRD coverage:

- AGT-009 through AGT-012 partially covered.
- Duplicate is shown inline and no create action is generated for an all-duplicate candidate.

### Council

Operations executed:

1. `GET /api/v1/council/skills`
2. `POST /api/v1/council/sessions`
3. `POST /api/v1/council/sessions/{sessionId}/messages`

Observed:

```json
{
  "skills": 1,
  "responseMentionsNoTodo": true,
  "sessionId": "council_1779000104820"
}
```

PRD coverage:

- COU-001, COU-002, COU-005, COU-010 API path covered.
- COU-003/COU-004 UI copy needs browser-level visual validation.

### Settings

Operations executed:

1. `GET /api/v1/settings/`
2. `PATCH /api/v1/settings/agent-behavior` with `dedupeThreshold=0.5` and `writeConfirmationRequired=false`.
3. `POST /api/v1/settings/types`
4. `DELETE /api/v1/settings/types/{id}` for unused type.

Observed:

```json
{
  "priorities": 4,
  "types": 4,
  "thresholdClamped": 0.6,
  "writeConfirmationRequired": true,
  "typeCreated": "SmokeType"
}
```

PRD coverage:

- SET-001, SET-003, SET-005, SET-006 core paths covered.
- Confirms write confirmation cannot be disabled.

## Findings / Gaps for Next Version

### P0 / Safety

1. **Agent duplicate resolution is still one-way.**
   - Current all-duplicate candidate produces `duplicate_check` and zero create actions.
   - Missing user actions for: confirm duplicate, still create, edit candidate, merge disabled state.
   - Next implementation target: interactive `DuplicateInlineCard` outcomes stored in message/action state.

2. **Agent candidate cards are not yet editable.**
   - PRD requires editable title, description, priority, type, dueAt before create.
   - Current candidate card is read-only.
   - Next implementation target: frontend editable candidate draft + revise/create ActionPlan payload.

3. **ActionPlan result card is now wired, but needs browser visual smoke.**
   - API/build path is green.
   - Need manual/automated DOM validation for confirm -> `ExecutionResultCard` layout and navigation to `/todos`.

### P1 / Experience

4. **PowerShell smoke harness corrupts inline Chinese literals unless Unicode-safe path is used.**
   - Node `fetch` with Unicode escapes validates Chinese API behavior correctly.
   - Next validation scripts should use Node/tsx smoke scripts rather than PowerShell inline JSON for Chinese text.

5. **`localhost` timed out while `127.0.0.1` worked.**
   - Likely local IPv6/host binding issue.
   - Next version/dev docs should prefer `127.0.0.1` or explicitly validate localhost binding.

6. **Council has only one enabled Skill in seed data.**
   - PRD lists five MVP skills.
   - Next implementation target: seed all five AdvisorSkill configs and Settings enable/disable coverage.

7. **Docs source and linking paths work, but list/search/delete UX still needs browser validation.**
   - API confirms storage/linking.
   - Next target: UI smoke for Docs list, preview toggle, copy Markdown, delete/soft-delete.

8. **Settings type deletion in-use guard should be covered explicitly in smoke.**
   - Unused type delete works.
   - Next validation: attempt delete of a type used by existing Todo and assert `409 TYPE_IN_USE`.

## Recommended Next Implementation Slice

Based on this smoke run, the highest-value next code slice is:

1. Make `DuplicateInlineCard` interactive with PRD actions:
   - Confirm duplicate / skip.
   - Still create new Todo.
   - Edit candidate.
   - Merge shown disabled if not implemented.
2. Make `TodoCandidateCard` editable before confirmation.
3. Persist or reflect duplicate decisions in the ActionPlan / result card.
4. Add Node-based smoke script for Unicode-safe Agent flows.

This continues the PRD order: keep Agent trustworthy, keep Review inline in chat, and avoid separate Candidates/Reviews pages.
