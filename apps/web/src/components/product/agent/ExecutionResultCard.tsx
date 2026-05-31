import { AlertTriangle, CheckCircle2, FileText, ListTodo, SkipForward } from "lucide-react"
import type { ReactNode } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { AgentActionPlan, AgentPlannedAction, DuplicateMatch } from "@/features/agent/types"

interface ExecutionResultCardProps {
  plan: AgentActionPlan;
  skippedDuplicates?: DuplicateMatch[];
  onViewTodos?: () => void;
  onSaveToDoc?: () => void;
  isSavingDoc?: boolean;
  savedDocTitle?: string;
  saveDocError?: string;
  onRetry?: () => void;
  onViewTodo?: (todoId: string) => void;
  onViewDoc?: (docId: string) => void;
}

export function ExecutionResultCard({ plan, skippedDuplicates = [], onViewTodos, onSaveToDoc, isSavingDoc = false, savedDocTitle, saveDocError, onRetry, onViewTodo, onViewDoc }: ExecutionResultCardProps) {
  const executedActions = plan.actions.filter((action) => action.status === "executed")
  const failedActions = plan.actions.filter((action) => action.status === "failed")
  const hasFailures = failedActions.length > 0 || plan.status === "failed"

  return (
    <div className="honeydo-agent-card w-full max-w-[var(--content-max-sm)] p-5">
      <div className="honeydo-agent-kicker mb-4">
        <div className="honeydo-agent-core-icon" />
        <span>Execution Result</span>
      </div>

      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h3 className="honeydo-title text-base">{hasFailures ? "执行完成，但存在失败项" : "已完成执行"}</h3>
          <p className="mt-1 text-xs text-[var(--text-muted)]">成功、跳过和失败项分开展示；所有写入均发生在确认之后。</p>
        </div>
        <Badge variant={hasFailures ? "warning" : "success"}>{plan.status}</Badge>
      </div>

      <div className="space-y-4">
        <ResultSection icon={<CheckCircle2 size={14} />} title="成功" count={executedActions.length} emptyText="没有成功执行的动作。">
          {executedActions.map((action) => <div key={action.id}><ActionResultRow action={action} tone="success" onViewTodo={onViewTodo} onViewDoc={onViewDoc} /></div>)}
        </ResultSection>

        {skippedDuplicates.length > 0 && (
          <ResultSection icon={<SkipForward size={14} />} title="跳过重复" count={skippedDuplicates.length} emptyText="没有跳过项。">
            {skippedDuplicates.map((duplicate) => (
              <div key={`${duplicate.candidateTitle}-${duplicate.existingTodoId ?? duplicate.existingTitle}`} className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-hover)] p-3">
                <div className="text-sm text-[var(--text-primary)]">{duplicate.candidateTitle}</div>
                <div className="mt-1 text-xs text-[var(--text-muted)]">疑似重复：{duplicate.existingTitle} · {Math.round(duplicate.similarity * 100)}%</div>
                {duplicate.existingTodoId && <Button className="mt-2" variant="ghost" size="sm" onClick={() => onViewTodo?.(duplicate.existingTodoId)}>查看已有 Todo</Button>}
              </div>
            ))}
          </ResultSection>
        )}

        {failedActions.length > 0 && (
          <ResultSection icon={<AlertTriangle size={14} />} title="失败" count={failedActions.length} emptyText="没有失败项。">
            {failedActions.map((action) => <div key={action.id}><ActionResultRow action={action} tone="danger" onViewTodo={onViewTodo} onViewDoc={onViewDoc} /></div>)}
          </ResultSection>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--honeydo-border-subtle)] pt-4">
        <Button variant="secondary" size="sm" onClick={onViewTodos}><ListTodo size={14} /> 查看 Todo List</Button>
        <Button variant="ghost" size="sm" disabled={!onSaveToDoc || isSavingDoc || Boolean(savedDocTitle)} onClick={onSaveToDoc}><FileText size={14} /> {isSavingDoc ? "Saving" : savedDocTitle ? "Saved to Docs" : "Save Agent Summary"}</Button>
        {hasFailures && <Button variant="ghost" size="sm" disabled={!onRetry} onClick={onRetry}>Retry from original request</Button>}
        {savedDocTitle && <span className="text-xs text-[var(--text-muted)]">Saved: {savedDocTitle}</span>}
        {saveDocError && <span className="text-xs text-[var(--danger)]" role="alert">{saveDocError}</span>}
      </div>
    </div>
  )
}

function ResultSection({ icon, title, count, emptyText, children }: { icon: ReactNode; title: string; count: number; emptyText: string; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">
        {icon} {title} <span className="text-[var(--text-muted)]">{count}</span>
      </div>
      <div className="space-y-2">
        {count > 0 ? children : <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] p-3 text-xs text-[var(--text-muted)]">{emptyText}</div>}
      </div>
    </section>
  )
}

function ActionResultRow({ action, tone, onViewTodo, onViewDoc }: { action: AgentPlannedAction; tone: "success" | "danger"; onViewTodo?: (todoId: string) => void; onViewDoc?: (docId: string) => void }) {
  const todoId = getStringResult(action, "todoId") ?? action.targetId
  const docId = getStringResult(action, "docId")
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-hover)] p-3">
      <div className="flex items-start gap-3">
        <Badge variant={tone}>{action.type}</Badge>
        <div className="min-w-0 flex-1">
          <div className="text-sm text-[var(--text-primary)]">{action.previewText}</div>
          {todoId && <div className="mt-1 text-xs text-[var(--text-muted)]">Todo ID: {todoId}</div>}
          {docId && <div className="mt-1 text-xs text-[var(--text-muted)]">Doc ID: {docId}</div>}
          {action.error && <div className="mt-1 text-xs text-[var(--danger)]">{action.error}</div>}
          <div className="mt-2 flex flex-wrap gap-2">
            {todoId && <Button variant="ghost" size="sm" onClick={() => onViewTodo?.(todoId)}>查看 Todo</Button>}
            {docId && <Button variant="ghost" size="sm" onClick={() => onViewDoc?.(docId)}>查看 Doc</Button>}
          </div>
        </div>
      </div>
    </div>
  )
}

function getStringResult(action: AgentPlannedAction, key: string): string | undefined {
  const value = action.result?.[key]
  return typeof value === "string" ? value : undefined
}
