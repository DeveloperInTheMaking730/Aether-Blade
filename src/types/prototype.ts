export type ShaderModeId = 1 | 2 | 3 | 4;

export type PowerTierLevel = 1 | 2 | 3 | 4;

export type CombatModeType = 'melee' | 'magic' | 'sword' | 'gun';

export type IslandTheme = 'harbor' | 'ember' | 'tidefall' | 'basalt' | 'tempest' | 'sunken';

export type GodotFileCategory = 'scenes' | 'scripts' | 'shaders' | 'config';

export interface SceneTreeNode {
  name: string;
  type: string;
  script?: string;
  note?: string;
  children?: SceneTreeNode[];
}

export interface GodotFileEntry {
  path: string;
  filename: string;
  category: GodotFileCategory;
  language: 'gdscript' | 'glsl' | 'tscn' | 'ini' | 'markdown';
  summary: string;
  tree?: SceneTreeNode[];
  content: string;
}

export interface LorePowerSpec {
  id: number;
  name: string;
  theme: IslandTheme;
  colorHex: string;
  baseDmg: number;
  cooldown: number;
  staminaCost: number;
  researchCost: number;
}

export const THEME_POWERS: LorePowerSpec[] = [
  { id: 1, name: 'Harbor Strike', theme: 'harbor', colorHex: '#38bdf8', baseDmg: 15, cooldown: 0.4, staminaCost: 15, researchCost: 0 },
  { id: 2, name: 'Ember Burst', theme: 'ember', colorHex: '#fb923c', baseDmg: 32, cooldown: 0.5, staminaCost: 25, researchCost: 100 },
  { id: 3, name: 'Tide Surge', theme: 'tidefall', colorHex: '#0284c7', baseDmg: 28, cooldown: 0.35, staminaCost: 20, researchCost: 120 },
  { id: 4, name: 'Basalt Slam', theme: 'basalt', colorHex: '#475569', baseDmg: 45, cooldown: 0.7, staminaCost: 35, researchCost: 150 },
  { id: 5, name: 'Tempest Bolt', theme: 'tempest', colorHex: '#fbbf24', baseDmg: 35, cooldown: 0.28, staminaCost: 22, researchCost: 180 },
  { id: 6, name: 'Abyssal Secret', theme: 'sunken', colorHex: '#c084fc', baseDmg: 80, cooldown: 0.9, staminaCost: 50, researchCost: 400 },
];

export interface PowerTierSpec {
  tier: PowerTierLevel;
  label: string;
  speed: number;
  scale: number;
  damage: number;
  staminaCost: number;
  cooldown: number;
  range: number;
  colorHex: string;
  accentHex: string;
  description: string;
}

export const POWER_TIERS: Record<PowerTierLevel, PowerTierSpec> = {
  1: {
    tier: 1,
    label: 'Novice Pulse',
    speed: 12.0,
    scale: 0.45,
    damage: 12,
    staminaCost: 28,
    cooldown: 0.52,
    range: 18,
    colorHex: '#67e8f9',
    accentHex: '#0284c7',
    description: 'Slow, compact blade spark with steep stamina draw.',
  },
  2: {
    tier: 2,
    label: 'Azure Wave',
    speed: 19.0,
    scale: 0.85,
    damage: 24,
    staminaCost: 20,
    cooldown: 0.38,
    range: 24,
    colorHex: '#38bdf8',
    accentHex: '#2563eb',
    description: 'Balanced arc velocity with cleaner stamina efficiency.',
  },
  3: {
    tier: 3,
    label: 'Solar Crescent',
    speed: 27.0,
    scale: 1.35,
    damage: 42,
    staminaCost: 13,
    cooldown: 0.28,
    range: 32,
    colorHex: '#fbbf24',
    accentHex: '#d97706',
    description: 'Wide golden slash wave piercing targets quickly.',
  },
  4: {
    tier: 4,
    label: 'Aether Sever',
    speed: 36.0,
    scale: 2.0,
    damage: 70,
    staminaCost: 7,
    cooldown: 0.18,
    range: 42,
    colorHex: '#fb7185',
    accentHex: '#f59e0b',
    description: 'Massive high-velocity crescent with minimal stamina cost.',
  },
};

export interface ShaderModeSpec {
  id: ShaderModeId;
  key: string;
  name: string;
  shortName: string;
  summary: string;
}

export const SHADER_MODES: ShaderModeSpec[] = [
  { id: 1, key: '1', name: 'Realistic', shortName: 'Realistic', summary: 'Standard PBR lighting.' },
  { id: 2, key: '2', name: 'Anime Cel', shortName: 'Anime', summary: 'Bright cel shading & Sobel outlines.' },
  { id: 3, key: '3', name: 'Animated Cartoon', shortName: 'Animated', summary: 'Stylized cartoon quantization.' },
  { id: 4, key: '4', name: 'Pencil Sketch', shortName: 'Sketch', summary: 'Graphite cross-hatched ink lines.' },
];

export interface ProjectedTargetHud {
  id: string;
  screenX: number;
  screenY: number;
  hp: number;
  maxHp: number;
  visible: boolean;
  respawning: boolean;
  respawnProgress: number;
}

export interface DamageNumberHud {
  id: number;
  text: string;
  screenX: number;
  screenY: number;
  opacity: number;
  color: string;
  isCrit: boolean;
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  masteryXp: number;
  currency: number;
  gems: number;
  researchXp: number;
  powerTier: PowerTierLevel;
  combatMode: CombatModeType;
  activePowerIndex: number;
  isFlightActive: boolean;
  isAutoDodgeActive: boolean;
  isTransformed: boolean;
  oarfishActive: boolean;
  oarfishHp: number;
  oarfishMaxHp: number;
  oarfishKills: number;
  playerDeathsToOarfish: number;
  dealerPresent: boolean;
  islandsDiscoveredCount: number;
  dashCooldownRemaining: number;
  teleportCooldownRemaining: number;
  snipeCooldownRemaining: number;
  areaCooldownRemaining: number;
  ultimateCooldownRemaining: number;
  shaderMode: ShaderModeId;
  isSprinting: boolean;
  isGrounded: boolean;
  pointerLocked: boolean;
  statsCollapsed: boolean;
  hotbarCollapsed: boolean;
  currencyCollapsed: boolean;
  questCollapsed: boolean;
  menuOpen: boolean;
  lastLog: string;
  targets: ProjectedTargetHud[];
  damageNumbers: DamageNumberHud[];
}
