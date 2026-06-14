export interface TodoDedupeCandidateInput {
  title?: string;
  description?: string;
  sourceRawText?: string;
  dueAt?: string;
  priority?: string;
  type?: string;
  links?: Array<{ title?: string; url?: string }>;
}

export interface TodoDedupeOptions {
  threshold?: number;
  includeArchived?: boolean;
  workspaceId?: string;
}

export type DedupeCandidateInput = TodoDedupeCandidateInput;
export type DedupeOptions = TodoDedupeOptions;
