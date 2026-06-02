import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";

const badge = cva(
  "inline-flex items-center gap-1 font-medium rounded-full whitespace-nowrap border",
  {
    variants: {
      variant: {
        running: "bg-[rgba(34,197,94,0.15)] text-[#86efac] border-[rgba(34,197,94,0.3)]",
        paused: "bg-[rgba(234,179,8,0.15)] text-[#fde047] border-[rgba(234,179,8,0.3)]",
        done: "bg-[rgba(139,149,168,0.15)] text-[var(--muted-foreground)] border-[rgba(139,149,168,0.3)]",
        idle: "bg-[rgba(139,149,168,0.1)] text-[var(--muted-foreground)] border-[rgba(139,149,168,0.2)]",
        ok: "bg-[rgba(34,197,94,0.15)] text-[#86efac] border-[rgba(34,197,94,0.3)]",
        over: "bg-[rgba(220,38,38,0.15)] text-[#fca5a5] border-[rgba(220,38,38,0.3)]",
        pending: "bg-[rgba(234,179,8,0.15)] text-[#fde047] border-[rgba(234,179,8,0.3)]",
        speaking: "bg-[rgba(168,85,247,0.15)] text-[#c084fc] border-[rgba(168,85,247,0.3)]",
        waiting: "bg-[rgba(139,149,168,0.1)] text-[var(--muted-foreground)] border-[rgba(139,149,168,0.15)]",
        completed: "bg-[rgba(34,197,94,0.15)] text-[#86efac] border-[rgba(34,197,94,0.3)]",
        verified: "bg-[rgba(34,197,94,0.15)] text-[#86efac] border-[rgba(34,197,94,0.3)]",
        broken: "bg-[rgba(220,38,38,0.15)] text-[#fca5a5] border-[rgba(220,38,38,0.3)]",
      },
      size: {
        xs: "text-[10px] px-1.5 py-0.5",
        sm: "text-xs px-2 py-0.5",
      },
    },
    defaultVariants: {
      size: "sm",
    },
  },
);

interface StatusBadgeProps extends VariantProps<typeof badge> {
  children: React.ReactNode;
  pulse?: boolean;
  className?: string;
}

export default function StatusBadge({ variant, size, children, pulse, className }: StatusBadgeProps) {
  return (
    <span className={clsx(badge({ variant, size }), className)}>
      {pulse && (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-75" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
        </span>
      )}
      {children}
    </span>
  );
}
