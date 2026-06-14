import { ApiClientError } from "../../lib/api-client"

export function formatAgentMessageFailure(error: unknown): string {
  if (error instanceof ApiClientError) return formatAgentApiFailure(error.status)
  return "Honeydo Agent 暂时无法处理这条消息：本机页面和后台服务之间的连接中断。请确认服务仍在运行，然后重试。"
}

function formatAgentApiFailure(status?: number): string {
  if (status === undefined) {
    return "Honeydo Agent 暂时无法处理这条消息：页面没有连上后台服务。请确认 Honeydo 服务正在运行，然后重试。"
  }

  if (status === 401 || status === 403) {
    return "Honeydo Agent 暂时无法处理这条消息：当前会话没有通过访问授权。请刷新页面或检查访问 token 后重试。"
  }

  if (status === 404) {
    return "Honeydo Agent 暂时找不到当前对话。请新建一个 Agent 会话后再发送。"
  }

  if (status === 409) {
    return "Honeydo Agent 暂时无法继续这一步：当前对话或 ActionPlan 状态已经变化。请刷新会话后再重试。"
  }

  if (status === 429) {
    return "Honeydo Agent 当前请求过多，暂时无法继续处理。请稍等几秒后重试。"
  }

  if (status >= 500) {
    return "Honeydo Agent 暂时无法完成这次分析：后台服务在处理消息时出错。没有执行任何写入，请稍后重试；如果持续失败，请查看服务日志或联系维护者。"
  }

  if (status >= 400) {
    return "Honeydo Agent 没能处理这条输入。请换一种更明确的说法，或新建会话后重试。"
  }

  return "Honeydo Agent 暂时无法完成这次请求。请稍后重试。"
}
