import assert from "node:assert/strict";
import { apiError } from "./errors";

assert.deepEqual(apiError("TODO_NOT_FOUND", "Todo not found"), { error: { code: "TODO_NOT_FOUND", message: "Todo not found" } });
assert.deepEqual(apiError("HARNESS_RUN_FAILED", "Harness run failed", true, { runId: "run_1" }), {
  error: {
    code: "HARNESS_RUN_FAILED",
    message: "Harness run failed",
    details: { runId: "run_1" },
    retryable: true,
  },
});

console.log("errors.test passed");
