import type { HoneydoProductStore } from "../../product-store/product-store";

export function createDocPreviewResponse(productStore: HoneydoProductStore, sessionId: string, message: string): { sessionId: string; reply: string; cards: Array<{ type: string; payload: unknown }> } | undefined {
  if (!/总结|整理.*文档|生成.*文档|markdown|summary|summarize/i.test(message)) return undefined;
  const messages = Array.from(productStore.chatMessages.values()).filter((chatMessage) => chatMessage.sessionId === sessionId);
  const title = `Agent Summary - ${new Date().toISOString().slice(0, 10)}`;
  const transcript = messages
    .filter((chatMessage) => chatMessage.messageType !== "doc_preview")
    .slice(-12)
    .map((chatMessage) => `### ${chatMessage.role}\n\n${chatMessage.content}`)
    .join("\n\n");
  const markdown = `# ${title}\n\n## 背景\n\n${message}\n\n## 对话摘录\n\n${transcript || "暂无可总结对话。"}\n\n## 后续建议\n\n- [ ] 复核并保存这份 Agent Summary。\n`;
  return {
    sessionId,
    reply: "我已生成 Markdown 草稿预览；保存到 Docs 前请先复核。",
    cards: [{ type: "doc_preview", payload: { title, markdown, sourceType: "agent_chat", sourceSessionId: sessionId } }],
  };
}
