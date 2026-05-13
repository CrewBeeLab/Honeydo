# Agent Harness Integration Contract

PlanBee does not embed the generic Agent runtime. CrewBeeLab Agent Harness is a separate reusable repository that can host multiple SaaA Agent packages.

## Harness responsibilities

- Load Agent packages from local path, Git package, or registry.
- Run PI-based Agent sessions through a stable runtime adapter.
- Register tools from package manifests.
- Enforce permission policies before tool calls.
- Provide model provider adapters.
- Manage memory outside the model context.
- Emit run events, tool events, card events, and traces.
- Run package evals.

## PlanBee responsibilities

- Own PlanBee product data and business rules.
- Expose internal Agent Tool APIs.
- Create and execute ActionPlans after user confirmation.
- Persist product-side chat/card/action state.
- Receive Harness callbacks and forward safe events to Web UI.
- Keep Harness and run traces out of ordinary navigation.

## Stable API expected by PlanBee

```http
POST /harness/v1/runs
GET  /harness/v1/runs/{runId}
POST /harness/v1/runs/{runId}/resume
POST /harness/v1/runs/{runId}/cancel
GET  /harness/v1/runs/{runId}/events
```

## PI adapter boundary

Harness may implement this through PI internally:

```text
PlanBee Backend -> Harness API -> PiRuntimeAdapter -> PI Runtime
```

PlanBee code must not import PI directly.

## Callback boundary

Harness reports back to PlanBee through:

```http
POST  /internal/harness-callbacks/v1/runs/{runId}/events
PATCH /internal/harness-callbacks/v1/runs/{runId}/status
```

Callbacks must be signed or service-token protected in production.

## SaaA package boundary

`agent/planbee-agent` is PlanBee's SaaA package. It includes:

- `agent.manifest.yaml`
- prompts
- tool manifests
- confirmation and permission policies
- UI card schemas
- memory scope
- evals

This package is product-specific and belongs in the PlanBee repo; the runtime that loads it belongs in the Harness repo.
