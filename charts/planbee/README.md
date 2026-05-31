# PlanBee Helm Chart

This chart is the PlanBee-side K3s/Helm deployment skeleton for Web, API, Worker and optional product dependencies.

Waggle is intentionally not implemented here. Configure `waggle.baseUrl` and `waggle.serviceTokenSecretName` to point PlanBee at an externally installed Waggle release.

Required release checks:

```bash
npm run lint
npm run test
npm run build
helm lint charts/planbee
```
