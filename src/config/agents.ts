export const AGENT_COUNT = 22;

export const AGENT_COLORS = [
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#F97316',
  '#8B5CF6',
  '#06B6D4',
  '#EC4899',
] as const;

export const AGENT_ROLES = [
  'Typewriter',
  'Copy',
  'Typesetter',
  'Designer',
  'Architect',
  'Motion',
] as const;

export type AgentRole = (typeof AGENT_ROLES)[number];

export interface AgentProfile {
  id: number;
  name: string;
  color: string;
  textColor: string;
  role: AgentRole;
  orbitRadius: number;
  orbitSpeed: number;
  orbitPhase: number;
  speedFactor: number;
}

export const AGENTS: readonly AgentProfile[] = Object.freeze(
  Array.from({ length: AGENT_COUNT }, (_, i): AgentProfile => ({
    id: i,
    name: `Agent ${String(i + 1).padStart(2, '0')}`,
    color: AGENT_COLORS[i % AGENT_COLORS.length],
    textColor: '#050507',
    role: AGENT_ROLES[i % AGENT_ROLES.length],
    orbitRadius: 44 + (i % 5) * 16,
    orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.45 + (i % 4) * 0.14),
    orbitPhase: (i / AGENT_COUNT) * Math.PI * 2,
    speedFactor: 0.9 + (i % 5) * 0.06,
  })),
);
