import { forwardRef, useId } from "react";
import type { InputHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, className, id, ...props }, ref) => {
    const gerado = useId();
    const inputId = id ?? gerado;
    const idErro = inputId + "-erro";
    const idDica = inputId + "-dica";
    const descrito = error ? idErro : hint ? idDica : undefined;

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="text-sm font-medium text-conteudo"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={descrito}
          className={cn(
            "w-full rounded-lg border bg-surface px-3 py-2 text-sm text-conteudo",
            "placeholder:text-conteudo-muted",
            "focus:outline-none focus:ring-2 focus:ring-action focus:border-transparent",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            "transition-colors",
            error
              ? "border-danger focus:ring-danger"
              : "border-borda-control",
            className,
          )}
          {...props}
        />
        {error && (
          <p id={idErro} className="text-xs text-on-tint-danger">
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={idDica} className="text-xs text-conteudo-muted">
            {hint}
          </p>
        )}
      </div>
    );
  },
);

Input.displayName = "Input";
