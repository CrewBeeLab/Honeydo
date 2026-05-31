# Honeydo ProductIntegration

This directory defines the Honeydo product boundary for CAP v0.2 AgentPackages. The directory and protocol id currently remain `planbee` for compatibility.

- Honeydo Backend owns PostgreSQL data, confirmation UI, and deterministic ActionPlan execution.
- Waggle owns the run loop, tool proxy, permission guard, sandbox, traces, and eval runner.
- AgentPackages only receive the controlled Product Tool Provider tools listed in `tools.yaml`.
- CAP v0.2 sources can be compiled to Waggle v0.6 JSON manifests using the mapping in `product-integration.yaml`.
