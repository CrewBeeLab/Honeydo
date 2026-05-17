import type { CouncilSkill } from "@/features/council/types"
import { cn } from "@/lib/utils"

interface CouncilSkillTabsProps {
  skills: CouncilSkill[];
  activeSkillId: string | undefined;
  onChange: (skillId: string) => void;
}

export function CouncilSkillTabs({ skills, activeSkillId, onChange }: CouncilSkillTabsProps) {
  return (
    <div className="flex flex-wrap gap-4 max-w-full">
      {skills.map((skill) => {
        const isActive = activeSkillId === skill.id;
        return (
          <button
            key={skill.id}
            onClick={() => onChange(skill.id)}
            className="pb-skill-card flex-1 min-w-[200px] text-left transition-colors flex flex-col gap-3"
            data-active={isActive}
          >
            <div className="flex items-center gap-3">
              <div className="pb-skill-avatar" />
              <div className="pb-skill-name flex-1">{skill.name}</div>
            </div>
            <div className="pb-skill-desc line-clamp-2">{skill.description}</div>
          </button>
        );
      })}
    </div>
  )
}
