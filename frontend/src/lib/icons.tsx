import {
  Award, Bot, Braces, Brain, ChartColumn, Database, Flag, Flame, Footprints, GraduationCap, Hammer,
  MessageSquareText, Mountain, Network, Plug, Rocket, Sigma, Sparkles, Target, Terminal, Trophy,
  type LucideIcon,
} from "lucide-react";

const MODULE_ICONS: Record<string, LucideIcon> = {
  braces: Braces, database: Database, sigma: Sigma, chart: ChartColumn, brain: Brain, network: Network,
  message: MessageSquareText, sparkles: Sparkles, plug: Plug, bot: Bot, rocket: Rocket, trophy: Trophy,
};

const BADGE_ICONS: Record<string, LucideIcon> = {
  footprints: Footprints, flag: Flag, target: Target, mountain: Mountain, flame: Flame, terminal: Terminal,
  hammer: Hammer, "graduation-cap": GraduationCap, award: Award, ...MODULE_ICONS,
};

export function moduleIcon(key: string): LucideIcon {
  return MODULE_ICONS[key] ?? Braces;
}

export function badgeIcon(key: string): LucideIcon {
  return BADGE_ICONS[key] ?? Award;
}

/** Les 4 phases du parcours, déduites du numéro de module. */
export const PHASES = [
  { label: "Données", modules: [1, 2, 3, 4] },
  { label: "Modèles", modules: [5, 6] },
  { label: "IA générative et agents", modules: [7, 8, 9, 10] },
  { label: "Production", modules: [11, 12] },
];

export function phaseOf(order: number): string {
  return PHASES.find((p) => p.modules.includes(order))?.label ?? "";
}
