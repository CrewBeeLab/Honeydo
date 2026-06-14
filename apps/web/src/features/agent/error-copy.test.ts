import assert from "node:assert/strict"
import { ApiClientError } from "../../lib/api-client"
import { formatAgentMessageFailure } from "./error-copy"

assert.match(formatAgentMessageFailure(new ApiClientError("Request failed: Internal Server Error", 500)), /后台服务在处理消息时出错/)
assert.match(formatAgentMessageFailure(new ApiClientError("Request failed: Too Many Requests", 429)), /请求过多/)
assert.match(formatAgentMessageFailure(new ApiClientError("Request failed: Unauthorized", 401)), /访问授权/)

const internalServerErrorCopy = formatAgentMessageFailure(new ApiClientError("Request failed: Internal Server Error", 500))
assert.match(internalServerErrorCopy, /^错误原因：Request failed: Internal Server Error；HTTP 500。功能影响：/)
assert.match(internalServerErrorCopy, /没有完成这次分析，也没有执行任何写入/)

const validationErrorCopy = formatAgentMessageFailure(new ApiClientError("Request failed: Bad Request", 400))
assert.match(validationErrorCopy, /Request failed: Bad Request；HTTP 400/)
assert.match(validationErrorCopy, /当前请求参数/)

const networkErrorCopy = formatAgentMessageFailure(new Error("Failed to fetch"))
assert.match(networkErrorCopy, /错误原因：Failed to fetch/)
assert.match(networkErrorCopy, /本机页面和后台服务之间的连接中断/)

console.log("agent error copy test passed")
