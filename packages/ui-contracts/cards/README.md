# PlanBee UI Card Contracts

Agent-facing cards are persisted in `ChatMessage.payload` and rendered inline in the Agent/Council chat surfaces.

These cards are the product replacement for standalone Candidates and Reviews pages. Candidate review, duplicate handling, write confirmation, document preview, and execution feedback must remain in chat context unless a future product decision changes the ordinary product boundary.

Card families:

- `understanding`
- `candidate_todo`
- `duplicate_check`
- `action_plan`
- `execution_result`
- `doc_preview`
- `skill_response`
