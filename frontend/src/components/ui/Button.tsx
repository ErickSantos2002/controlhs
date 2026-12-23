import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "../../lib/utils";

type Variant = "primary" | "secondary" | "danger" | "success" | "ghost";
type Size = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary = ação principal (uma por bloco). ghost = ação terciária. */
  variant?: Variant;
  size?: Size;
  /** Mostra o anel de carregando e desabilita o botão junto. */
  loading?: boolean;
  /** Ícone à esquerda do rótulo (16px, stroke 1.75). Cede o lugar ao anel enquanto carrega. */
  icon?: ReactNode;
  fullWidth?: boolean;
  /**
   * Destino. Presente, o botão vira um `Link` com a mesma aparência —
   * navegação é link, ação é botão.
   */
  to?: string;
}

const variantClasses: Record<Variant, string> = {
  primary:
    "bg-action text-on-primary border-action hover:bg-action-hover hover:text-on-primary focus-visible:ring-action",
  secondary:
    "bg-surface text-conteudo border-borda hover:bg-surface-elevated hover:text-conteudo focus-visible:ring-action",
  danger:
    "bg-action-danger text-on-danger border-action-danger hover:bg-action-danger-hover hover:text-on-danger focus-visible:ring-danger",
  success:
    "bg-action-success text-on-success border-action-success hover:bg-action-success-hover hover:text-on-success focus-visible:ring-success",
  ghost:
    "bg-transparent text-conteudo-muted border-transparent hover:bg-surface-elevated hover:text-conteudo-muted focus-visible:ring-action",
};

const sizeClasses: Record<Size, string> = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2 text-sm",
  lg: "px-6 py-3 text-base",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  fullWidth = false,
  to,
  className,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(
    "inline-flex items-center justify-center gap-2 rounded-lg border font-medium leading-tight transition-colors hover:no-underline",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-base",
    "disabled:opacity-50 disabled:cursor-not-allowed",
    variantClasses[variant],
    sizeClasses[size],
    fullWidth && "w-full",
    className,
  );

  const conteudo = (
    <>
      {loading ? (
        // Decorativo: o rótulo do botão já diz o que está acontecendo, e um
        // aria-label aqui entraria no nome acessível do botão.
        <span
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-current border-t-transparent animate-[hs-spin_0.7s_linear_infinite]"
        />
      ) : (
        icon
      )}
      {children}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={classes} {...(props as Record<string, unknown>)}>
        {conteudo}
      </Link>
    );
  }

  return (
    <button className={classes} disabled={disabled || loading} {...props}>
      {conteudo}
    </button>
  );
}
