export interface PlanBeeDoc {
  id: string;
  title: string;
  date: string;
  source: string;
  todosCount: number;
  tags: string[];
}

export interface LinkedTodo {
  id: string;
  title: string;
  completed?: boolean;
}

export interface MarkdownDocument extends PlanBeeDoc {
  markdown: string;
  linkedTodos?: LinkedTodo[];
}
