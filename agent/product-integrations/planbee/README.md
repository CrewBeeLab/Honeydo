# PlanBee ProductIntegration

This directory defines the PlanBee product boundary for CAP v0.2 AgentPackages.

- PlanBee Backend owns PostgreSQL data, confirmation UI, and deterministic ActionPlan execution.
- BeeLoop owns the run loop, tool proxy, permission guard, sandbox, traces, and eval runner.
- AgentPackages only receive the controlled Product Tool Provider tools listed in `tools.yaml`.
- CAP v0.2 sources can be compiled to BeeLoop v0.5 JSON manifests using the mapping in `product-integration.yaml`.
