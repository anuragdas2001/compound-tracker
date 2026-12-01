import {
  Activity,
  BookOpen,
  Brain,
  Code,
  Droplet,
  Dumbbell,
  Flame,
  Heart,
  Moon,
  Music,
  Sparkles,
  Sun,
  Target,
  type LucideIcon,
} from "lucide-react";

export const HABIT_ICON_OPTIONS: Array<{ id: string; label: string; icon: LucideIcon }> = [
  { id: "target", label: "Target", icon: Target },
  { id: "flame", label: "Flame", icon: Flame },
  { id: "dumbbell", label: "Fitness", icon: Dumbbell },
  { id: "book", label: "Reading", icon: BookOpen },
  { id: "droplet", label: "Hydration", icon: Droplet },
  { id: "brain", label: "Focus", icon: Brain },
  { id: "code", label: "Code", icon: Code },
  { id: "heart", label: "Wellness", icon: Heart },
  { id: "moon", label: "Sleep", icon: Moon },
  { id: "sun", label: "Morning", icon: Sun },
  { id: "sparkles", label: "Mindful", icon: Sparkles },
  { id: "music", label: "Creative", icon: Music },
];

export const HABIT_CATEGORIES = [
  "Health",
  "Fitness",
  "Mindfulness",
  "Learning",
  "Productivity",
  "Sleep",
  "Other",
] as const;

const ICON_LOOKUP: Record<string, LucideIcon> = {
  target: Target,
  flame: Flame,
  dumbbell: Dumbbell,
  book: BookOpen,
  droplet: Droplet,
  brain: Brain,
  code: Code,
  heart: Heart,
  moon: Moon,
  sun: Sun,
  sparkles: Sparkles,
  music: Music,
  activity: Activity,
};

export function getHabitIcon(iconId?: string | null): LucideIcon {
  if (!iconId) return Target;
  return ICON_LOOKUP[iconId.toLowerCase()] || Target;
}

export const APP_THEME_COLORS: Record<string, string> = {
  green: "22, 163, 74",
  blue: "59, 130, 246",
  purple: "168, 85, 247",
  rose: "244, 63, 94",
  gold: "245, 158, 11",
};

