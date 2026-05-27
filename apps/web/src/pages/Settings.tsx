import { useEffect, useMemo, useState, type ReactNode } from "react"
import type { AdvisorSkill, PriorityConfig, TypeConfig } from "@planbee/shared"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/layout/PageHeader"
import { WorkbenchLayout } from "@/components/layout/WorkbenchLayout"
import { useAppStore, type ThemeMode } from "@/store"
import {
  useCouncilSkillSettingsQuery,
  useCreateCouncilSkillMutation,
  useCreateTypeMutation,
  useDeleteCouncilSkillMutation,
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

interface SkillDraft {
  name: string;
  shortName: string;
  description: string;
  bestFor: string;
  style: string;
  disclaimer: string;
  enabled: boolean;
}

const EMPTY_SKILL_DRAFT: SkillDraft = {
  name: "",
  shortName: "",
  description: "",
  bestFor: "",
  style: "",
  disclaimer: "这是用户自定义的 AI 决策辅助 Skill，不代表真实人物本人。",
  enabled: true,
}

export default function Settings() {
  const settingsQuery = useSettingsQuery()
  const councilSkillsQuery = useCouncilSkillSettingsQuery()
  const replacePrioritiesMutation = useReplacePrioritiesMutation()
  const createTypeMutation = useCreateTypeMutation()
  const updateTypeMutation = useUpdateTypeMutation()
  const deleteTypeMutation = useDeleteTypeMutation()
  const createCouncilSkillMutation = useCreateCouncilSkillMutation()
  const updateAgentBehaviorMutation = useUpdateAgentBehaviorMutation()
  const updateCouncilSkillMutation = useUpdateCouncilSkillMutation()
  const deleteCouncilSkillMutation = useDeleteCouncilSkillMutation()
  const { theme, setTheme } = useAppStore()

  const [priorityDrafts, setPriorityDrafts] = useState<PriorityConfig[]>([])
  const [typeDrafts, setTypeDrafts] = useState<Record<string, TypeDraft>>({})
  const [skillDrafts, setSkillDrafts] = useState<Record<string, SkillDraft>>({})
  const [newSkillDraft, setNewSkillDraft] = useState<SkillDraft>(EMPTY_SKILL_DRAFT)
  const [newTypeName, setNewTypeName] = useState("")
  const [newTypeDescription, setNewTypeDescription] = useState("")
  const [dedupeThreshold, setDedupeThreshold] = useState("0.82")
  const [deleteSecondConfirm, setDeleteSecondConfirm] = useState(true)
  const [developerMode, setDeveloperMode] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | undefined>()
  const [errorMessage, setErrorMessage] = useState<string | undefined>()

  const sortedTypes = useMemo(() => [...(settingsQuery.data?.types ?? [])].sort((left, right) => left.sortOrder - right.sortOrder), [settingsQuery.data?.types])
  const sortedPriorities = useMemo(() => [...priorityDrafts].sort((left, right) => left.rank - right.rank), [priorityDrafts])
  const isSavingSettings = replacePrioritiesMutation.isPending || updateAgentBehaviorMutation.isPending || createTypeMutation.isPending || updateTypeMutation.isPending || deleteTypeMutation.isPending || createCouncilSkillMutation.isPending || updateCouncilSkillMutation.isPending || deleteCouncilSkillMutation.isPending

  useEffect(() => {
    const settings = settingsQuery.data
    if (!settings) return
    setPriorityDrafts(settings.priorities.map((priority) => ({ ...priority })))
    setTypeDrafts(Object.fromEntries(settings.types.map((type) => [type.id, { name: type.name, description: type.description ?? "", sortOrder: String(type.sortOrder) }])))
    setDedupeThreshold(String(settings.agentBehavior.dedupeThreshold))
    setDeleteSecondConfirm(settings.agentBehavior.deleteSecondConfirm)
  }, [settingsQuery.data])

  useEffect(() => {
    setSkillDrafts(Object.fromEntries((councilSkillsQuery.data ?? []).map((skill) => [skill.id, skillToDraft(skill)])))
  }, [councilSkillsQuery.data])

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
        deleteSecondConfirm: true,
      },
      {
        onSuccess: (settings) => {
          setDedupeThreshold(String(settings.dedupeThreshold))
          setDeleteSecondConfirm(true)
          showStatus("Agent behavior saved. Write confirmation remains locked on.")
        },
        onError: (error) => showError(error, "Agent behavior failed to save."),
      },
    )
  }

  function handleToggleCouncilSkill(skillId: string, enabled: boolean) {
    updateCouncilSkillMutation.mutate(
      { skillId, body: { enabled } },
      {
        onSuccess: () => showStatus("Council Skill setting saved."),
        onError: (error) => showError(error, "Council Skill setting failed to save."),
      },
    )
  }

  function updateSkillDraft(skillId: string, patch: Partial<SkillDraft>) {
    setSkillDrafts((current) => ({ ...current, [skillId]: { ...current[skillId], ...patch } }))
  }

  function updateNewSkillDraft(patch: Partial<SkillDraft>) {
    setNewSkillDraft((current) => ({ ...current, ...patch }))
  }

  function handleCreateCouncilSkill() {
    const body = skillDraftToInput(newSkillDraft)
    if (!body.name) return
    createCouncilSkillMutation.mutate(body, {
      onSuccess: () => {
        setNewSkillDraft(EMPTY_SKILL_DRAFT)
        showStatus("Council Skill created.")
      },
      onError: (error) => showError(error, "Council Skill creation failed."),
    })
  }

  function handleSaveCouncilSkill(skill: AdvisorSkill) {
    const draft = skillDrafts[skill.id]
    if (!draft?.name.trim()) return
    updateCouncilSkillMutation.mutate(
      { skillId: skill.id, body: skillDraftToInput(draft) },
      {
        onSuccess: () => showStatus("Council Skill saved."),
        onError: (error) => showError(error, "Council Skill update failed."),
      },
    )
  }

  function handleDeleteCouncilSkill(skill: AdvisorSkill) {
    const confirmed = window.confirm(`Delete Council Skill "${skill.name}"? This only removes the Skill configuration and does not delete Docs or Todos.`)
    if (!confirmed) return
    deleteCouncilSkillMutation.mutate(skill.id, {
      onSuccess: () => showStatus("Council Skill deleted."),
      onError: (error) => showError(error, "Council Skill delete failed."),
    })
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
              <SettingField label="Delete second confirm" description="Hard invariant for destructive Todo flows.">
                <label className="flex h-9 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--surface-2)] px-3 text-sm text-[var(--text-muted)]">
                  <Checkbox checked={deleteSecondConfirm} disabled /> Locked on
                </label>
              </SettingField>
            </div>
            <div className="flex items-center justify-between rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-4 text-sm text-[var(--text-secondary)]">
              <span>Current effective policy: write confirmation is {agentBehavior.writeConfirmationRequired ? "enabled" : "disabled"}, threshold is {agentBehavior.dedupeThreshold}.</span>
              <Button variant="secondary" disabled={updateAgentBehaviorMutation.isPending || isSavingSettings} onClick={handleSaveAgentBehavior}>Save behavior</Button>
            </div>
          </Card>
        </SettingsSection>

        <SettingsSection title="Theme" description="Theme is local to this browser and supports system preference.">
          <Card className="p-6">
            <div className="flex flex-wrap gap-2">
              {(["dark", "light", "system"] as ThemeMode[]).map((mode) => (
                <Button key={mode} variant={theme === mode ? "secondary" : "ghost"} size="sm" onClick={() => setTheme(mode)}>{mode}</Button>
              ))}
            </div>
          </Card>
        </SettingsSection>

        <SettingsSection title="Council Skills" description="Council Skills are user-designed. The seed item is only an editable example; deleting every Skill leaves Council without a selectable advisor until you add one.">
          <Card className="space-y-4 p-6">
            {councilSkillsQuery.isLoading && <div className="text-sm text-[var(--text-muted)]">Loading Council Skills...</div>}
            {councilSkillsQuery.isError && <div className="text-sm text-[var(--danger)]">Council Skills failed to load.</div>}
            {!councilSkillsQuery.isLoading && (councilSkillsQuery.data ?? []).length === 0 && <div className="rounded-[var(--radius-card)] border border-dashed border-[var(--border-default)] p-4 text-sm text-[var(--text-muted)]">No Council Skills yet. Add one below to make Council available.</div>}
            {(councilSkillsQuery.data ?? []).map((skill) => {
              const draft = skillDrafts[skill.id] ?? skillToDraft(skill)
              return (
                <div key={skill.id} className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-4">
                  <div className="grid gap-3 md:grid-cols-[1fr_180px_auto_auto]">
                    <Input value={draft.name} onChange={(event) => updateSkillDraft(skill.id, { name: event.target.value })} placeholder="Skill name" aria-label={`${skill.name} Skill name`} />
                    <Input value={draft.shortName} onChange={(event) => updateSkillDraft(skill.id, { shortName: event.target.value })} placeholder="Short name" aria-label={`${skill.name} short name`} />
                    <Button variant="secondary" size="sm" disabled={updateCouncilSkillMutation.isPending || !draft.name.trim()} onClick={() => handleSaveCouncilSkill(skill)}>Save</Button>
                    <Button variant="danger" size="sm" disabled={deleteCouncilSkillMutation.isPending} onClick={() => handleDeleteCouncilSkill(skill)}>Delete</Button>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <Input value={draft.description} onChange={(event) => updateSkillDraft(skill.id, { description: event.target.value })} placeholder="Description" />
                    <Input value={draft.bestFor} onChange={(event) => updateSkillDraft(skill.id, { bestFor: event.target.value })} placeholder="Best for, comma separated" />
                    <Input value={draft.style} onChange={(event) => updateSkillDraft(skill.id, { style: event.target.value })} placeholder="Thinking style" />
                    <Input value={draft.disclaimer} onChange={(event) => updateSkillDraft(skill.id, { disclaimer: event.target.value })} placeholder="Disclaimer" />
                  </div>
                  <label className="mt-3 flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                    <Checkbox checked={skill.enabled} disabled={updateCouncilSkillMutation.isPending} onChange={(event) => handleToggleCouncilSkill(skill.id, event.target.checked)} /> Enabled in Council
                  </label>
                </div>
              )
            })}
            <div className="rounded-[var(--radius-card)] border border-dashed border-[var(--border-default)] p-4">
              <div className="mb-3 text-sm font-medium text-[var(--text-primary)]">Create Council Skill</div>
              <div className="grid gap-3 md:grid-cols-2">
                <Input value={newSkillDraft.name} onChange={(event) => updateNewSkillDraft({ name: event.target.value })} placeholder="Skill name" />
                <Input value={newSkillDraft.shortName} onChange={(event) => updateNewSkillDraft({ shortName: event.target.value })} placeholder="Short name" />
                <Input value={newSkillDraft.description} onChange={(event) => updateNewSkillDraft({ description: event.target.value })} placeholder="Description" />
                <Input value={newSkillDraft.bestFor} onChange={(event) => updateNewSkillDraft({ bestFor: event.target.value })} placeholder="Best for, comma separated" />
                <Input value={newSkillDraft.style} onChange={(event) => updateNewSkillDraft({ style: event.target.value })} placeholder="Thinking style" />
                <Input value={newSkillDraft.disclaimer} onChange={(event) => updateNewSkillDraft({ disclaimer: event.target.value })} placeholder="Disclaimer" />
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]"><Checkbox checked={newSkillDraft.enabled} onChange={(event) => updateNewSkillDraft({ enabled: event.target.checked })} /> Enabled by default</label>
                <Button variant="secondary" disabled={createCouncilSkillMutation.isPending || !newSkillDraft.name.trim()} onClick={handleCreateCouncilSkill}>Create Skill</Button>
              </div>
            </div>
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

function skillToDraft(skill: AdvisorSkill): SkillDraft {
  return {
    name: skill.name,
    shortName: skill.shortName,
    description: skill.description,
    bestFor: skill.bestFor.join(", "),
    style: skill.style,
    disclaimer: skill.disclaimer,
    enabled: skill.enabled,
  }
}

function skillDraftToInput(draft: SkillDraft): Pick<AdvisorSkill, "name"> & Partial<Pick<AdvisorSkill, "shortName" | "description" | "bestFor" | "style" | "disclaimer" | "enabled">> {
  return {
    name: draft.name.trim(),
    shortName: draft.shortName.trim() || undefined,
    description: draft.description.trim() || undefined,
    bestFor: splitCommaList(draft.bestFor),
    style: draft.style.trim() || undefined,
    disclaimer: draft.disclaimer.trim() || undefined,
    enabled: draft.enabled,
  }
}

function splitCommaList(value: string): string[] {
  return value.split(/[,，]/).map((item) => item.trim()).filter(Boolean)
}
