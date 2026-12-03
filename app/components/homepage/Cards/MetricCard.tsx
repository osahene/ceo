import type { ComponentType } from "react";
import { Delta } from "../../ui/StatCard";
import type { Tone } from "../../ui/Badge";

export interface MetricCardProps {
  title: string;
  value: number | string;
  /** e.g. "+12.5%" - leave empty to hide. */
  change?: string;
  icon: ComponentType<{ className?: string }>;
  /** Legacy gradient class (e.g. "from-blue-500 to-cyan-500"); mapped to a calm tone. */
  color?: string;
  tone?: Tone;
  hint?: string;
  delay?: number;
}

const iconTones: Record<Tone, string> = {
  neutral: "bg-surface-muted text-muted",
  primary: "bg-primary-soft text-primary-text",
  success: "bg-success-soft text-success-text",
  warning: "bg-warning-soft text-warning-text",
  danger: "bg-danger-soft text-danger-text",
  info: "bg-info-soft text-info-text",
};

function toneFromGradient(color = ""): Tone {
  if (/green|emerald|teal/.test(color)) return "success";
  if (/yellow|amber|orange/.test(color)) return "warning";
  if (/red|rose/.test(color)) return "danger";
  if (/purple|pink|violet|cyan|sky/.test(color)) return "info";
  return "primary";
}

export default function MetricCard({ title, value, change, icon: Icon, color, tone, hint }: MetricCardProps) {
  const t = tone ?? toneFromGradient(color);
  const parsed = change ? parseFloat(change.replace(/[^\d.-]/g, "")) : NaN;
  const display = typeof value === "number" ? value.toLocaleString("en-GH") : value;

  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted">{title}</p>
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${iconTones[t]}`}>
          <Icon className="size-[18px]" aria-hidden />
        </span>
      </div>
      <p className="tabular mt-1 truncate text-2xl font-semibold tracking-tight text-foreground">{display}</p>
      {(Number.isFinite(parsed) || hint) && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
          {Number.isFinite(parsed) && <Delta value={parsed} />}
          {hint && <span>{hint}</span>}
        </div>
      )}
    </div>
  );
}
