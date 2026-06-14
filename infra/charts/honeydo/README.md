# Honeydo Helm Chart

This chart is the Honeydo-side K3s/Helm deployment skeleton for one Honeydo application workload plus optional product dependencies.

Current runnable release deployment is provided by `docker-compose.release.yml` and the scripts documented in `docs/user/cicd.md` and `docs/user/operations-manual.md`. The Helm chart remains a future K3s production boundary, but it still needs full Kubernetes templates before replacing the Docker Compose release baseline.

Waggle is intentionally not implemented here. Configure `waggle.baseUrl` and `waggle.serviceTokenSecretName` to point Honeydo at an externally installed Waggle release.

Required release checks:

```bash
npm run lint
npm run test
npm run build
helm lint infra/charts/honeydo
```
