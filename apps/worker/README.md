# PlanBee Worker

`apps/worker` is the PlanBee-owned async job boundary. It is reserved for jobs such as embeddings, dedupe batch checks, document summaries, chat-to-Markdown export retries, audit archival and object export.

This app must not contain BeeLoop run-loop, PI runtime, Agent sandbox or generic Harness code. BeeLoop remains an external repository.
