import assert from "node:assert/strict"
import { ApiClientError } from "../../lib/api-client"
import { formatAgentMessageFailure } from "./error-copy"

assert.match(formatAgentMessageFailure(new ApiClientError("Request failed: Internal Server Error", 500)), /后台服务在处理消息时出错/)
assert.match(formatAgentMessageFailure(new ApiClientError("Request failed: Too Many Requests", 429)), /请求过多/)
assert.match(formatAgentMessageFailure(new ApiClientError("Request failed: Unauthorized", 401)), /访问授权/)
assert.equal(formatAgentMessageFailure(new ApiClientError("Request failed: Internal Server Error", 500)).includes("Request failed"), false)

console.log("agent error copy test passed")
