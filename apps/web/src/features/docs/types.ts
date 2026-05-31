export interface HoneydoDoc {
  id: string;
  title: string;
  date: string;
  source: string;
  sourceType: "agent_chat" | "decision_council" | "manual" | "idea_note";
  sourceSessionId?: string;
  todosCount: number;
  tags: string[];
  updatedAt: string;
}

export interface LinkedTodo {
  id: string;
  title: string;
  completed?: boolean;
}

export interface MarkdownDocument extends HoneydoDoc {
  markdown: string;
  linkedTodos?: LinkedTodo[];
}
