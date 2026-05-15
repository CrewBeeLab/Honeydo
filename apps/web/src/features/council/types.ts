export interface CouncilSkill {
  id: string;
  name: string;
  shortName: string;
  description: string;
  style: string;
  disclaimer?: string;
  avatar: string;
}

export interface CouncilMessage {
  id: string;
  role: "user" | "council" | "system";
  content?: string;
  skillId?: string;
  answer?: string;
  reason?: string[];
  risk?: string;
  nextStep?: string;
  createdAt: string;
}

export interface CouncilSession {
  id: string;
  activeSkillId: string;
  messages: CouncilMessage[];
}
