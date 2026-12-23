import type { InputHTMLAttributes, ReactNode } from "react";
import { useId } from "react";
import { cn } from "../../lib/utils";

export interface SwitchProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "onChange" | "type" | "size" | "checked"
  > {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  disabled?: boolean;
  size?: "sm" | "md";
}

const MEDIDAS = {
  sm: { trilho: "w-11 h-6", bolinha: "w-4 h-4", desloca: "translate-x-5" },
  md: { trilho: "w-12 h-7", bolinha: "w-5 h-5", desloca: "translate-x-5" },
} as const;

export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
  size = "md",
  className,
  id,
  ...props
}: SwitchProps) {
  const gerado = useId();
  const inputId = id ?? gerado;
  const m = MEDIDAS[size];

  return (
    <label
      htmlFor={inputId}
      className={cn(
        "inline-flex items-center gap-3 text-sm text-conteudo",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        className,
      )}
    >
      <span className={cn("relative shrink-0", m.trilho)}>
        <input
          id={inputId}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="peer absolute h-px w-px opacity-0"
          {...props}
        />

        {/* O trilho. Ligado: preenchido com --action, que já se distingue do
            painel. Desligado: superfície elevada com contorno em --text-muted,
            porque é o contorno que dá o limite perceptível — o preenchimento
            sozinho fica em 1,10:1. */}
        <span
          aria-hidden="true"
          className={cn(
            "block h-full w-full rounded-full border transition-colors",
            "peer-focus-visible:ring-2 peer-focus-visible:ring-action peer-focus-visible:ring-offset-2",
            checked
              ? "bg-action border-action"
              : "bg-surface-elevated border-borda-control",
          )}
        />

        <span
          aria-hidden="true"
          className={cn(
            "absolute top-1/2 left-1 -translate-y-1/2 rounded-full shadow-sm transition-transform",
            checked ? "bg-on-primary" : "bg-borda-control",
            m.bolinha,
            checked && m.desloca,
          )}
        />
      </span>

      {label ? <span>{label}</span> : null}
    </label>
  );
}
