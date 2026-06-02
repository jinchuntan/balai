interface MetricCardProps {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
}

export default function MetricCard({ label, value, icon }: MetricCardProps) {
  return (
    <div className="glass rounded-xl p-3 flex flex-col gap-1">
      <div className="flex items-center gap-1.5 text-[var(--muted-foreground)]">
        {icon && <span className="opacity-70">{icon}</span>}
        <span className="text-[10px] uppercase tracking-wider font-medium">{label}</span>
      </div>
      <span className="text-lg font-bold tabular-nums text-[var(--foreground)]">{value}</span>
    </div>
  );
}
