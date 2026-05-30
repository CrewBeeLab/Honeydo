export type WorkItemKind = 'todo' | 'idea';

export type WorkItemStatus =
  | 'inbox'
  | 'active'
  | 'in_progress'
  | 'waiting'
  | 'done'
  | 'cancelled'
  | 'archived';

export interface Priority {
  id: string;
  code: string;
  name: string;
  rank: number;
  color?: string;
  isDefault?: boolean;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
}

export interface ItemType {
  id: string;
  name: string;
  description?: string;
}

export interface Tag {
  id: string;
  name: string;
  color?: string;
}

export interface ItemLink {
  title: string;
  url: string;
}

export interface WorkItem {
  id: string;
  workspaceId: string;
  kind: WorkItemKind;
  title: string;
  summary?: string;
  description?: string;
  status: WorkItemStatus;
  priority?: Priority;
  category?: Category;
  type?: ItemType;
  tags?: Tag[];
  dueAt?: string;
  startAt?: string;
  reminderAt?: string;
  links?: ItemLink[];
  linkedDocIds?: string[];
  sourceRawText?: string;
  sourceSessionId?: string;
  sourceDocId?: string;
  createdVia: 'manual' | 'agent' | 'import' | 'api';
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  archivedAt?: string;
}

export type CandidateStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'duplicate'
  | 'needs_review'
  | 'created';

export interface ExtractionCandidate {
  id: string;
  workspaceId: string;
  kind: WorkItemKind;
  title: string;
  description?: string;
  priorityGuess?: Priority;
  categoryGuess?: Category;
  typeGuess?: ItemType;
  tagsGuess?: Tag[];
  rawText: string;
  dueAt?: string;
  confidence?: number;
  status: CandidateStatus;
  createdAt: string;
}

export type AgentActionPlanStatus =
  | 'pending_confirmation'
  | 'confirmed'
  | 'executing'
  | 'executed'
  | 'cancelled'
  | 'expired'
  | 'failed';

export interface AgentPlannedAction {
  id: string;
  type: string;
  targetId?: string;
  previewText: string;
  payload?: Record<string, unknown>;
  requiresReview?: boolean;
  status?: 'pending' | 'executed' | 'failed';
  result?: Record<string, unknown>;
  error?: string;
}

export interface AgentActionPlan {
  id: string;
  workspaceId: string;
  userId: string;
  userMessage: string;
  understandingText: string;
  summary: string;
  actions: AgentPlannedAction[];
  riskLevel: 'low' | 'medium' | 'high';
  requiresConfirmation: boolean;
  status: AgentActionPlanStatus;
  createdAt: string;
}
