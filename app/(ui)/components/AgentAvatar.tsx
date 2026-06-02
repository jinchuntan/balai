import { clsx } from "clsx";
import {
  Scale,
  Wrench,
  Shield,
  Users,
  HardHat,
  Bot,
} from "lucide-react";
import { ROLE_AVATAR_BG, ROLE_COLORS } from "./constants";

const ROLE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  penghulu: Scale,
  ops: Wrench,
  committee: Shield,
  resident: Users,
  contractor: HardHat,
  system: Bot,
};

interface AgentAvatarProps {
  role: string;
  size?: "sm" | "md" | "lg";
  speaking?: boolean;
  className?: string;
}

const sizeClasses = {
  sm: "w-7 h-7",
  md: "w-9 h-9",
  lg: "w-11 h-11",
};

const iconSizes = {
  sm: "w-3.5 h-3.5",
  md: "w-4 h-4",
  lg: "w-5 h-5",
};

export default function AgentAvatar({ role, size = "md", speaking, className }: AgentAvatarProps) {
  const Icon = ROLE_ICONS[role] ?? Bot;
  const bg = ROLE_AVATAR_BG[role] ?? ROLE_AVATAR_BG.system;
  const color = ROLE_COLORS[role] ?? ROLE_COLORS.system;

  return (
    <div
      className={clsx(
        "rounded-full flex items-center justify-center shrink-0 relative",
        sizeClasses[size],
        bg,
        speaking && "animate-agent-pulse",
        className,
      )}
      style={speaking ? { "--pulse-color": color } as React.CSSProperties : undefined}
    >
      <span style={{ color }}>
        <Icon className={iconSizes[size]} />
      </span>
    </div>
  );
}
