# Honeydo ProductIntegration

This directory defines the Honeydo product boundary for CAP v0.2 AgentPackages.

- Honeydo Backend owns PostgreSQL data, confirmation UI, and deterministic ActionPlan execution.
- Waggle owns the run loop, tool proxy, permission guard, sandbox, traces, and eval runner.
- AgentPackages only receive the controlled Product Tool Provider tools listed in `tools.yaml`.
- Waggle 0.7.0 package startup seeds Tool Registry from its package-local `config/tool-registry.sample.json`; merge `waggle-tool-registry.sample.json` into that file and restart Waggle before running Honeydo AgentPackages.
- CAP v0.2 sources can be compiled to Waggle manifests using the mapping in `product-integration.yaml`.
- Waggle v1.3 Provider Protocol metadata lives in `provider.bundle.yaml`; the runnable Provider Server is mounted at `/waggle-provider/v1`.
- `ProviderAvailability` is only a candidate scope. Per-run active capability must come from AgentPackage `providerRequirements`, `RunProviderRequest`, and Waggle-created `RunProviderSurface`.
- Product Mode model selection is run-scoped: Honeydo may pass `modelRequest` from env/BYOK, but raw model keys must not be stored in AgentPackage manifests, callbacks, traces, or evidence.
