import { Tabs } from "@/components/ui/tabs"
import type { CouncilSkill } from "@/features/council/types"

interface CouncilSkillTabsProps {
  skills: CouncilSkill[];
  activeSkillId: string;
  onChange: (skillId: string) => void;
}

export function CouncilSkillTabs({ skills, activeSkillId, onChange }: CouncilSkillTabsProps) {
  return <Tabs value={activeSkillId} onValueChange={onChange} className="max-w-full overflow-x-auto" items={skills.map((skill) => ({ value: skill.id, label: skill.name, icon: <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-tertiary)]" aria-hidden /> }))} />
}
