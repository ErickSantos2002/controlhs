import type { ReactNode } from "react";
import { cn } from "../../lib/utils";


export type KpiTone =
  | "neutral"
  | "primary"
  | "info"
  | "success"
  | "warning"
  | "danger";

const filete: Record<KpiTone, string> = {
  neutral: "border-l-borda-strong",
  primary: "border-l-primary",
  info: "border-l-info",
  success: "border-l-success",
  warning: "border-l-warning",
  danger: "border-l-danger",
};

const fundoIcone: Record<KpiTone, string> = {
  neutral: "bg-surface-elevated text-conteudo-muted",
  primary: "bg-tint-primary text-on-tint-primary",
  info: "bg-tint-info text-on-tint-info",
  success: "bg-tint-success text-on-tint-success",
  warning: "bg-tint-warning text-on-tint-warning",
  danger: "bg-tint-danger text-on-tint-danger",
};

const numero: Record<KpiTone, string> = {
  neutral: "text-conteudo-heading",
  primary: "text-on-tint-primary",
  info: "text-on-tint-info",
  success: "text-on-tint-success",
  warning: "text-on-tint-warning",
  danger: "text-on-tint-danger",
};

export interface KpiCardProps {
  label: string;
  value: number | string;
  /** Segunda linha, menor: o que o número está contando. */
  sub?: string;
  /** Ícone de 20px. O tom já pinta o fundo e a cor dele. */
  icon?: ReactNode;
  tone?: KpiTone;
  className?: string;
}

export function KpiCard({
  label,
  value,
  sub,
  icon,
  tone = "neutral",
  className,
}: KpiCardProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-l-4 border-borda bg-surface p-5",
        filete[tone],
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-conteudo-muted">
            {label}
          </p>
          <p className={cn("mt-2 text-3xl font-bold tabular-nums", numero[tone])}>
            {value}
          </p>
          {sub && <p className="mt-1.5 text-xs text-conteudo-muted">{sub}</p>}
        </div>
        {icon && (
          <span
            aria-hidden="true"
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
              fundoIcone[tone],
            )}
          >
            {icon}
          </span>
        )}
      </div>
    </div>
  );
}
