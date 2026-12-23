import { cn } from "../../lib/utils";

type BadgeVariant =
  | "primary"
  | "secondary"
  | "danger"
  | "warning"
  | "info"
  | "success"
  | "muted";

export interface BadgeProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  variant?: BadgeVariant;
  children: React.ReactNode;
}

const variantClasses: Record<BadgeVariant, string> = {
  primary: "bg-tint-primary text-on-tint-primary border-primary/30",
  secondary: "bg-tint-neutral text-on-tint-neutral border-borda",
  danger: "bg-tint-danger text-on-tint-danger border-danger/30",
  warning: "bg-tint-warning text-on-tint-warning border-warning/30",
  info: "bg-tint-info text-on-tint-info border-info/30",
  success: "bg-tint-success text-on-tint-success border-success/30",
  muted: "bg-tint-neutral text-on-tint-neutral border-borda",
};

export function Badge({
  variant = "secondary",
  children,
  className,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
