import { ApiClientError } from "../../lib/api-client"

export function formatAgentMessageFailure(error: unknown): string {
  if (error instanceof ApiClientError) return formatAgentApiFailure(error)
  return buildAgentFailureCopy(readableErrorReason(error), "本机页面和后台服务之间的连接中断。", "请确认服务仍在运行，然后重试。")
}

function formatAgentApiFailure(error: ApiClientError): string {
  const reason = readableErrorReason(error)
  const status = error.status
  if (status === undefined) {
    return buildAgentFailureCopy(reason, "页面没有连上后台服务。", "请确认 Honeydo 服务正在运行，然后重试。")
  }

  if (status === 401 || status === 403) {
    return buildAgentFailureCopy(reason, "当前会话没有通过访问授权，Agent 不能读取或更新这次对话。", "请刷新页面或检查访问 token 后重试。")
  }

  if (status === 404) {
    return buildAgentFailureCopy(reason, "Honeydo Agent 找不到当前对话，无法把这条消息追加到会话中。", "请新建一个 Agent 会话后再发送。")
  }

  if (status === 409) {
    return buildAgentFailureCopy(reason, "当前对话或 ActionPlan 状态已经变化，Agent 不能在旧状态上继续处理。", "请刷新会话后再重试。")
  }

  if (status === 429) {
    return buildAgentFailureCopy(reason, "Honeydo Agent 当前请求过多，暂时无法继续处理。", "请稍等几秒后重试。")
  }

  if (status >= 500) {
    return buildAgentFailureCopy(reason, "后台服务在处理消息时出错，Honeydo Agent 没有完成这次分析，也没有执行任何写入。", "请稍后重试；如果持续失败，请查看服务日志或联系维护者。")
  }

  if (status >= 400) {
    return buildAgentFailureCopy(reason, "Honeydo Agent 没能处理这条输入或当前请求参数。", "请换一种更明确的说法，或新建会话后重试。")
  }

  return buildAgentFailureCopy(reason, "Honeydo Agent 暂时无法完成这次请求。", "请稍后重试。")
}

function readableErrorReason(error: unknown): string {
  if (error instanceof ApiClientError) {
    const status = error.status === undefined ? undefined : `HTTP ${error.status}`
    return [error.message, status].filter(Boolean).join("；")
  }

  if (error instanceof Error && error.message.trim()) return error.message.trim()
  return "未知错误"
}

function buildAgentFailureCopy(reason: string, functionalImpact: string, nextStep: string): string {
  return `错误原因：${reason}。功能影响：${functionalImpact} 下一步：${nextStep}`
}
