# PlanBee Helm Chart

This chart is the PlanBee-side K3s/Helm deployment skeleton for Web, API, Worker and optional product dependencies.

BeeLoop is intentionally not implemented here. Configure `beeloop.baseUrl` and `beeloop.serviceTokenSecretName` to point PlanBee at an externally installed BeeLoop release.

Required release checks:

```bash
npm run lint
npm run test
npm run build
helm lint charts/planbee
```
