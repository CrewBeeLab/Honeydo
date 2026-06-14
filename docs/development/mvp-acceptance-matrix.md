# Honeydo MVP Acceptance Matrix

Source: PRD v0.4, sections 18 and core P0/P1 flows. This matrix defines the MVP release-candidate acceptance gate and links each area to automated evidence where available.

Status legend: `Automated E2E` = covered by `npm run test:e2e` against Prisma/PostgreSQL; `API/domain test` = covered by `npm run test`; `Static guard` = covered by product/contract CI; `Manual RC` = must be checked manually before external release; `Deferred` = explicitly outside the current MVP RC scope.

| Area | PRD acceptance | Status | Evidence |
| --- | --- | --- | --- |
| IA | `/` redirects to `/todos` | Automated E2E | `tests/e2e/mvp.spec.ts` information architecture test |
| IA | Ordinary nav only shows Todos / Agent / Council / Docs / Settings | Automated E2E + Static guard | `tests/e2e/mvp.spec.ts`, `npm run ci:product` |
| IA | Dashboard/Candidates/Reviews/Harness/Packages/Ideas are not ordinary routes | Automated E2E + Static guard | forbidden route assertions, product guard |
| Todos | View active/open Todo list | Automated E2E + API/domain test | manual Todo flow, product routes test |
| Todos | Priority View and Type View work | Automated E2E | manual Todo flow switches to Type view |
| Todos | Manual create/edit/complete/archive/delete baseline | Automated E2E + API/domain test | create/complete in E2E; API route tests cover edit/archive/delete |
| Todos | Search/filter by text and fields | Automated E2E + API/domain test | Todo search in E2E; route tests cover filters |
| Todos | Todo Detail and linked Docs context | Automated E2E + API/domain test | Docs link flow shows `1 Docs`; product routes link/unlink tests |
| Agent | Natural-language chat entry | Automated E2E + API/domain test | Agent flow sends messages through `/agent` UI |
| Agent | Writes create ActionPlan and do not write before confirmation | Automated E2E + API/domain test | pre-confirm API assertion; action-plan service tests |
| Agent | Candidate Todo cards are shown and editable | Automated E2E + API/domain test | candidate card assertion; route extraction tests |
| Agent | Duplicate card is inline, explains reason, and merge is disabled if not implemented | Automated E2E + API/domain test | duplicate card + disabled merge assertion; dedupe route tests |
| Agent | Delete/archive requires second confirmation and defaults to archive | Automated E2E + API/domain test | second-confirm flow; action-plan executor tests |
| Agent | Execution result separates success/skip/failure and allows navigation to Todos | Automated E2E + Manual RC | result card assertion; click-through should be manually checked in RC |
| Agent | Generate Markdown draft from Agent chat before saving to Docs | Automated E2E | Agent doc preview assertion |
| Council | Skill list, single Skill chat, and disclaimer are visible | Automated E2E + API/domain test | Council E2E; Council route tests |
| Council | Council never directly mutates Todo | API/domain test + Static guard | Council route boundary, CAP/package policy guards |
| Council | Summarize to Markdown and save Decision Note | Automated E2E | Council Decision Note save flow |
| Docs | List/open/edit/preview Markdown document | Automated E2E | Docs create/edit/save flow |
| Docs | Create manual note and Idea Note | Automated E2E + Manual RC | manual note in E2E; Idea Note button should be manually sampled |
| Docs | Link/unlink Todo and reflect link in Todo context | Automated E2E + API/domain test | Docs link E2E; product route tests |
| Docs | Copy/export/delete Markdown | Manual RC | UI controls exist; browser clipboard/download/delete confirmation require manual RC sampling |
| Settings | Priorities/types are readable and persisted through ProductStore | API/domain test | settings-state and product-routes tests |
| Settings | Agent behavior config keeps write confirmation locked | API/domain test | settings-state tests |
| Settings | Council Skill enable/disable and custom Skill CRUD | API/domain test | product-routes test |
| Settings | Theme and Developer Mode | Manual RC / Deferred | Theme local behavior manual; Developer Mode remains P2/hidden |
| Reliability | API errors are readable and non-secret | API/domain test | errors test |
| Reliability | Browser main flows are regression-tested | Automated E2E | `npm run test:e2e` |
| Reliability | Full build/type/schema/product/contracts pass | Static guard | `npm run typecheck`, `npm run build`, `npm run prisma:validate`, `npm run ci:product`, `npm run ci:contracts` |
| Out of scope | Real pgvector embedding pipeline | Deferred | Current dedupe is FTS-ready weighted rule scoring only |
| Out of scope | Multi-user auth/OIDC/CSRF and team permissions | Deferred | MVP assumes single workspace/user unless token auth is configured |
| Out of scope | Multi-Skill debate, Kanban/Gantt/Calendar, Harness Console | Deferred | PRD non-goals / roadmap |

## Release-candidate command gate

Run these before declaring MVP RC:

```bash
npm run typecheck
npm run test
npm run build
npm run prisma:validate
npm run ci:product
npm run ci:contracts
npm run test:e2e
```

E2E and local preview require a reachable PostgreSQL/pgvector database. The default local URL is `postgresql://honeydo:honeydo@localhost:15432/honeydo` from `docker-compose.yml`.

If Playwright browsers are not installed on the machine, run once:

```bash
npm run test:e2e:install
```

## Manual RC checklist

- Verify copy/export/delete document interactions in a real browser, including clipboard/download permissions.
- Verify Todo Detail direct editing and Source Raw Text display for Agent-created Todos.
- Verify visual tone: low-noise buttons, no strong CTA pressure on confirmation cards, honey color used sparingly.
- Verify failure recovery by simulating API/network failure for Todo save, Agent execution, Council response, and Docs save.
- Verify Developer Mode remains hidden from ordinary navigation.
