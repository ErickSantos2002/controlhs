import type { InputHTMLAttributes, ReactNode } from "react";
import { useEffect, useId, useRef } from "react";
import { cn } from "../../lib/utils";

export interface CheckboxProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "onChange" | "type" | "checked"
  > {
  checked: boolean;
  /** Traço no lugar do visto — grupo parcialmente marcado. */
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  /** Conteúdo à direita. É o nome acessível do controle. */
  label?: ReactNode;
  /** Segunda linha, menor, explicando a consequência de marcar. */
  hint?: ReactNode;
  disabled?: boolean;
}

export function Checkbox({
  checked,
  indeterminate = false,
  onChange,
  label,
  hint,
  disabled = false,
  className,
  id,
  ...props
}: CheckboxProps) {
  const gerado = useId();
  const inputId = id ?? gerado;
  const idDica = inputId + "-dica";
  // Só aponta quando a dica está de fato na tela: ela mora DENTRO do rótulo, e
  // sem `label` não é renderizada. Apontar mesmo assim seria `aria-describedby`
  // para um `id` inexistente — que o leitor de tela ignora em silêncio.
  const descrito = hint && label ? idDica : undefined;
  const ref = useRef<HTMLInputElement>(null);

  // A propriedade `indeterminate` não existe como atributo HTML: só se marca
  // pelo DOM. Sem isto o traço apareceria e o estado anunciado seria "não
  // marcado" — desenho certo, informação errada.
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <label
      htmlFor={inputId}
      className={cn(
        "inline-flex items-start gap-2 text-sm leading-4 text-conteudo",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        className,
      )}
    >
      <input
        ref={ref}
        id={inputId}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-checked={indeterminate ? "mixed" : checked}
        aria-describedby={descrito}
        onChange={(e) => onChange(e.target.checked)}
        className="peer absolute h-px w-px opacity-0"
        {...props}
      />

      <span
        aria-hidden="true"
        className={cn(
          "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border transition-colors",
          "peer-focus-visible:ring-2 peer-focus-visible:ring-action peer-focus-visible:ring-offset-2",
          checked || indeterminate
            ? "border-action bg-action"
            : "border-borda-control bg-surface",
        )}
      >
        {indeterminate ? (
          // O traço do estado misto. `--text-on-primary` e não branco: sobre o
          // `--action` do escuro o branco cai a 2,69:1.
          <span className="h-0.5 w-2 rounded-sm bg-on-primary" />
        ) : checked ? (
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-on-primary"
          >
            <path d="M5 13l4 4L19 7" />
          </svg>
        ) : null}
      </span>

      {label ? (
        <span>
          {label}
          {hint ? (
            <span
              id={idDica}
              className="mt-0.5 block text-xs text-conteudo-muted"
            >
              {hint}
            </span>
          ) : null}
        </span>
      ) : null}
    </label>
  );
}
