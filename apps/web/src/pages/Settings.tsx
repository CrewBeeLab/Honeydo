import { useEffect, useMemo, useState, type ReactNode } from "react"
import type { PriorityConfig, TypeConfig } from "@planbee/shared"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/layout/PageHeader"
import { WorkbenchLayout } from "@/components/layout/WorkbenchLayout"
import {
  useCouncilSkillSettingsQuery,
  useCreateTypeMutation,
  useDeleteTypeMutation,
  useReplacePrioritiesMutation,
  useSettingsQuery,
  useUpdateAgentBehaviorMutation,
  useUpdateCouncilSkillMutation,
  useUpdateTypeMutation,
} from "@/features/settings/hooks"

interface TypeDraft {
  name: string;
  description: string;
  sortOrder: string;
}

export default function Settings() {
  const settingsQuery = useSettingsQuery()
  const councilSkillsQuery = useCouncilSkillSettingsQuery()
  const replacePrioritiesMutation = useReplacePrioritiesMutation()
  const createTypeMutation = useCreateTypeMutation()
  const updateTypeMutation = useUpdateTypeMutation()
  const deleteTypeMutation = useDeleteTypeMutation()
  const updateAgentBehaviorMutation = useUpdateAgentBehaviorMutation()
  const updateCouncilSkillMutation = useUpdateCouncilSkillMutation()

  const [priorityDrafts, setPriorityDrafts] = useState<PriorityConfig[]>([])
  const [typeDrafts, setTypeDrafts] = useState<Record<string, TypeDraft>>({})
  const [newTypeName, setNewTypeName] = useState("")
  const [newTypeDescription, setNewTypeDescription] = useState("")
  const [dedupeThreshold, setDedupeThreshold] = useState("0.82")
  const [deleteSecondConfirm, setDeleteSecondConfirm] = useState(true)
  const [developerMode, setDeveloperMode] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | undefined>()
  const [errorMessage, setErrorMessage] = useState<string | undefined>()

  const sortedTypes = useMemo(() => [...(settingsQuery.data?.types ?? [])].sort((left, right) => left.sortOrder - right.sortOrder), [settingsQuery.data?.types])
  const sortedPriorities = useMemo(() => [...priorityDrafts].sort((left, right) => left.rank - right.rank), [priorityDrafts])
  const isSavingSettings = replacePrioritiesMutation.isPending || updateAgentBehaviorMutation.isPending || createTypeMutation.isPending || updateTypeMutation.isPending || deleteTypeMutation.isPending || updateCouncilSkillMutation.isPending

  useEffect(() => {
    const settings = settingsQuery.data
    if (!settings) return
    setPriorityDrafts(settings.priorities.map((priority) => ({ ...priority })))
    setTypeDrafts(Object.fromEntries(settings.types.map((type) => [type.id, { name: type.name, description: type.description ?? "", sortOrder: String(type.sortOrder) }])))
    setDedupeThreshold(String(settings.agentBehavior.dedupeThreshold))
    setDeleteSecondConfirm(settings.agentBehavior.deleteSecondConfirm)
  }, [settingsQuery.data])

  function updatePriorityDraft(code: PriorityConfig["code"], patch: Partial<Pick<PriorityConfig, "name" | "rank" | "isDefault">>) {
    setPriorityDrafts((current) => current.map((priority) => {
      if (patch.isDefault === true) {
        return priority.code === code ? { ...priority, ...patch, isDefault: true } : { ...priority, isDefault: false }
      }
      return priority.code === code ? { ...priority, ...patch } : priority
    }))
  }

  function handleSavePriorities() {
    const priorities = sortedPriorities.map((priority, index) => ({ ...priority, rank: index + 1 }))
    replacePrioritiesMutation.mutate(priorities, {
      onSuccess: () => showStatus("Priority settings saved."),
      onError: (error) => showError(error, "Priority settings failed to save."),
    })
  }

  function handleCreateType() {
    const name = newTypeName.trim()
    if (!name) return
    createTypeMutation.mutate(
      { name, description: newTypeDescription.trim() || undefined },
      {
        onSuccess: () => {
          setNewTypeName("")
          setNewTypeDescription("")
          showStatus("Type created.")
        },
        onError: (error) => showError(error, "Type creation failed."),
      },
    )
  }

  function handleSaveType(type: TypeConfig) {
    const draft = typeDrafts[type.id]
    if (!draft?.name.trim()) return
    updateTypeMutation.mutate(
      {
        typeId: type.id,
        body: {
          name: draft.name.trim(),
          description: draft.description.trim() || undefined,
          sortOrder: toPositiveInteger(draft.sortOrder, type.sortOrder),
        },
      },
      {
        onSuccess: () => showStatus("Type saved."),
        onError: (error) => showError(error, "Type update failed."),
      },
    )
  }

  function handleDeleteType(type: TypeConfig) {
    const confirmed = window.confirm(`Archive/delete type "${type.name}"? Types already used by Todos cannot be deleted.`)
    if (!confirmed) return
    deleteTypeMutation.mutate(type.id, {
      onSuccess: () => showStatus("Type deleted."),
      onError: (error) => showError(error, "Type delete failed. It may still be used by existing Todos."),
    })
  }

  function updateTypeDraft(typeId: string, patch: Partial<TypeDraft>) {
    setTypeDrafts((current) => ({ ...current, [typeId]: { ...current[typeId], ...patch } }))
  }

  function handleSaveAgentBehavior() {
    updateAgentBehaviorMutation.mutate(
      {
        dedupeThreshold: Number(dedupeThreshold),
        deleteSecondConfirm,
      },
      {
        onSuccess: (settings) => {
          setDedupeThreshold(String(settings.dedupeThreshold))
          setDeleteSecondConfirm(settings.deleteSecondConfirm)
          showStatus("Agent behavior saved. Write confirmation remains locked on.")
        },
        onError: (error) => showError(error, "Agent behavior failed to save."),
      },
    )
  }

  function handleToggleCouncilSkill(skillId: string, enabled: boolean) {
    updateCouncilSkillMutation.mutate(
      { skillId, enabled },
      {
        onSuccess: () => showStatus("Council Skill setting saved."),
        onError: (error) => showError(error, "Council Skill setting failed to save."),
      },
    )
  }

  function showStatus(message: string) {
    setErrorMessage(undefined)
    setStatusMessage(message)
  }

  function showError(error: unknown, fallback: string) {
    setStatusMessage(undefined)
    setErrorMessage(error instanceof Error ? error.message : fallback)
  }

  if (settingsQuery.isLoading) {
    return <WorkbenchLayout className="max-w-5xl" header={<PageHeader title="Settings" />}><div className="text-sm text-[var(--text-muted)]">Loading settings...</div></WorkbenchLayout>
  }

  if (settingsQuery.isError || !settingsQuery.data) {
    return <WorkbenchLayout className="max-w-5xl" header={<PageHeader title="Settings" />}><div className="text-sm text-[var(--danger)]">Settings failed to load. Check the API service and retry.</div></WorkbenchLayout>
  }

  const agentBehavior = settingsQuery.data.agentBehavior

  return (
    <WorkbenchLayout className="max-w-5xl" header={<PageHeader title="Settings" description="Weak entry for taxonomy, Agent safety behavior, Council Skills, and gated Developer Mode." />}>
      <div className="space-y-8 pb-10">
        {(statusMessage || errorMessage) && (
          <div className={errorMessage ? "rounded-[var(--radius-card)] border border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-sm text-[var(--danger)]" : "rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-3 text-sm text-[var(--text-secondary)]"}>
            {errorMessage ?? statusMessage}
          </div>
        )}

        <SettingsSection title="Priorities" description="Priority order drives the Todos Priority View. P1 remains the highest priority.">
          <Card className="space-y-4 p-6">
            <div className="grid grid-cols-[90px_1fr_80px_90px] gap-3 text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
              <span>Code</span>
              <span>Name</span>
              <span>Rank</span>
              <span>Default</span>
            </div>
            {sortedPriorities.map((priority) => (
              <div key={priority.code} className="grid grid-cols-[90px_1fr_80px_90px] items-center gap-3">
                <div className="font-mono text-sm text-[var(--text-secondary)]">{priority.code}</div>
                <Input value={priority.name} onChange={(event) => updatePriorityDraft(priority.code, { name: event.target.value })} />
                <Input type="number" min={1} value={priority.rank} onChange={(event) => updatePriorityDraft(priority.code, { rank: toPositiveInteger(event.target.value, priority.rank) })} />
                <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
                  <Checkbox checked={Boolean(priority.isDefault)} onChange={(event) => updatePriorityDraft(priority.code, { isDefault: event.target.checked })} />
                  default
                </div>
              </div>
            ))}
            <div className="flex justify-end">
              <Button variant="secondary" disabled={replacePrioritiesMutation.isPending} onClick={handleSavePriorities}>Save priorities</Button>
            </div>
          </Card>
        </SettingsSection>

        <SettingsSection title="Types" description="Types support Todo grouping and Agent-readable taxonomy.">
          <Card className="space-y-5 p-6">
            <div className="space-y-3">
              {sortedTypes.map((type) => {
                const draft = typeDrafts[type.id] ?? { name: type.name, description: type.description ?? "", sortOrder: String(type.sortOrder) }
                return (
                  <div key={type.id} className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-4">
                    <div className="grid grid-cols-[1fr_90px_auto_auto] items-center gap-3">
                      <Input value={draft.name} onChange={(event) => updateTypeDraft(type.id, { name: event.target.value })} aria-label={`${type.name} type name`} />
                      <Input type="number" min={1} value={draft.sortOrder} onChange={(event) => updateTypeDraft(type.id, { sortOrder: event.target.value })} aria-label={`${type.name} sort order`} />
                      <Button variant="secondary" size="sm" disabled={updateTypeMutation.isPending || !draft.name.trim()} onClick={() => handleSaveType(type)}>Save</Button>
                      <Button variant="danger" size="sm" disabled={deleteTypeMutation.isPending} onClick={() => handleDeleteType(type)}>Delete</Button>
                    </div>
                    <Input className="mt-3" value={draft.description} onChange={(event) => updateTypeDraft(type.id, { description: event.target.value })} placeholder="Optional description" />
                  </div>
                )
              })}
            </div>

            <div className="rounded-[var(--radius-card)] border border-dashed border-[var(--border-default)] p-4">
              <div className="mb-3 text-sm font-medium text-[var(--text-primary)]">Create type</div>
              <div className="grid grid-cols-[1fr_1fr_auto] gap-3">
                <Input value={newTypeName} onChange={(event) => setNewTypeName(event.target.value)} placeholder="Type name, e.g. 评审" />
                <Input value={newTypeDescription} onChange={(event) => setNewTypeDescription(event.target.value)} placeholder="Optional description" />
                <Button variant="secondary" disabled={createTypeMutation.isPending || !newTypeName.trim()} onClick={handleCreateType}>Create</Button>
              </div>
            </div>
          </Card>
        </SettingsSection>

        <SettingsSection title="Agent behavior" description="Safety rules stay product-owned. Write confirmation cannot be disabled from Settings.">
          <Card className="space-y-5 p-6">
            <div className="grid gap-4 md:grid-cols-3">
              <SettingField label="Dedupe threshold" description="Minimum is clamped by backend safety floor.">
                <Input type="number" min={0.6} max={1} step={0.01} value={dedupeThreshold} onChange={(event) => setDedupeThreshold(event.target.value)} />
              </SettingField>
              <SettingField label="Write confirmation" description="Hard invariant for all Agent writes.">
                <label className="flex h-9 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-2)] px-3 text-sm text-[var(--text-muted)]">
                  <Checkbox checked={agentBehavior.writeConfirmationRequired} disabled /> Locked on
                </label>
              </SettingField>
              <SettingField label="Delete second confirm" description="Required for destructive Todo flows.">
                <label className="flex h-9 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--input-bg)] px-3 text-sm text-[var(--text-secondary)]">
                  <Checkbox checked={deleteSecondConfirm} onChange={(event) => setDeleteSecondConfirm(event.target.checked)} /> Enabled
                </label>
              </SettingField>
            </div>
            <div className="flex items-center justify-between rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-4 text-sm text-[var(--text-secondary)]">
              <span>Current effective policy: write confirmation is {agentBehavior.writeConfirmationRequired ? "enabled" : "disabled"}, threshold is {agentBehavior.dedupeThreshold}.</span>
              <Button variant="secondary" disabled={updateAgentBehaviorMutation.isPending || isSavingSettings} onClick={handleSaveAgentBehavior}>Save behavior</Button>
            </div>
          </Card>
        </SettingsSection>

        <SettingsSection title="Council Skills" description="Disabled Skills disappear from the Council selection list; Council remains no-write by policy.">
          <Card className="space-y-3 p-6">
            {councilSkillsQuery.isLoading && <div className="text-sm text-[var(--text-muted)]">Loading Council Skills...</div>}
            {councilSkillsQuery.isError && <div className="text-sm text-[var(--danger)]">Council Skills failed to load.</div>}
            {(councilSkillsQuery.data ?? []).map((skill) => (
              <div key={skill.id} className="flex items-start justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-4">
                <div className="min-w-0">
                  <div className="font-medium text-[var(--text-primary)]">{skill.name}</div>
                  <div className="mt-1 text-sm text-[var(--text-muted)]">{skill.description}</div>
                  <div className="mt-2 text-xs text-[var(--text-tertiary)]">{skill.disclaimer}</div>
                </div>
                <label className="flex shrink-0 items-center gap-2 text-sm text-[var(--text-secondary)]">
                  <Checkbox checked={skill.enabled} disabled={updateCouncilSkillMutation.isPending} onChange={(event) => handleToggleCouncilSkill(skill.id, event.target.checked)} /> Enabled
                </label>
              </div>
            ))}
          </Card>
        </SettingsSection>

        <SettingsSection title="Developer Mode" description="Developer and Harness concepts stay gated behind Settings and are not ordinary navigation entries.">
          <Card className="p-6">
            <div className="flex items-center justify-between gap-6">
              <div>
                <div className="font-medium text-[14px] text-[var(--text-primary)]">Developer Mode</div>
                <div className="mt-1 text-[13px] text-[var(--text-muted)]">Enable local diagnostics entry points in a later iteration. No Harness route is added to ordinary navigation.</div>
              </div>
              <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                <Checkbox checked={developerMode} onChange={(event) => setDeveloperMode(event.target.checked)} /> {developerMode ? "Enabled locally" : "Disabled"}
              </label>
            </div>
          </Card>
        </SettingsSection>
      </div>
    </WorkbenchLayout>
  )
}

function SettingsSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section>
      <div className="mb-4 border-b border-[var(--border-subtle)] pb-2">
        <h2 className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">{title}</h2>
        <p className="mt-1 text-[13px] text-[var(--text-muted)]">{description}</p>
      </div>
      {children}
    </section>
  )
}

function SettingField({ label, description, children }: { label: string; description: string; children: ReactNode }) {
  return (
    <label className="space-y-2">
      <span className="block text-sm font-medium text-[var(--text-primary)]">{label}</span>
      <span className="block text-xs text-[var(--text-muted)]">{description}</span>
      {children}
    </label>
  )
}

function toPositiveInteger(value: string | number, fallback: number): number {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 1) return fallback
  return Math.round(parsed)
}
