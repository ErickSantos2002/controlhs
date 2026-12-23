import type { ReactNode } from "react";
import { cn } from "../../lib/utils";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";

type AlertVariant = "info" | "success" | "warning" | "danger";


const variantClasses: Record<AlertVariant, string> = {
  info: "bg-tint-info text-on-tint-info border-info/30",
  success: "bg-tint-success text-on-tint-success border-success/30",
  warning: "bg-tint-warning text-on-tint-warning border-warning/30",
  danger: "bg-tint-danger text-on-tint-danger border-danger/30",
};

const iconNames: Record<AlertVariant, IconName> = {
  info: "info",
  success: "check",
  warning: "warning",
  danger: "error",
};

const papeis: Record<AlertVariant, "alert" | "status"> = {
  info: "status",
  success: "status",
  warning: "status",
  danger: "alert",
};

export interface AlertProps {
  variant?: AlertVariant;
  live?: boolean;
  title?: string;
  children: ReactNode;
  className?: string;
  onDismiss?: () => void;
}

export function Alert({
  variant = "info",
  title,
  children,
  className,
  onDismiss,
  live = true,
}: AlertProps) {
  return (
    <div
      role={live ? papeis[variant] : undefined}
      className={cn(
        "flex gap-3 rounded-lg border p-4 text-sm",
        variantClasses[variant],
        className,
      )}
    >
      <Icon name={iconNames[variant]} size={20} strokeWidth={2} className="shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <p className="mb-0.5 font-medium">{title}</p>}
        <div>{children}</div>
      </div>
      {onDismiss && (
        <button
          // `type="button"` porque o aviso vive dentro de formulário: sem ele o
          // padrão do HTML é `submit`, e fechar o aviso enviaria o formulário.
          type="button"
          onClick={onDismiss}
          className={cn(
            "shrink-0 rounded p-0.5 transition-colors",
            // Véu neutro que inverte com o tema — `--text-body` é escuro no
            // claro e claro no escuro. Não é tinta semântica, é realce de
            // superfície, e por isso a opacidade aqui é legítima.
            "hover:bg-conteudo/10",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action",
          )}
          aria-label="Fechar"
        >
          <Icon name="close" size={16} strokeWidth={2} />
        </button>
      )}
    </div>
  );
}
