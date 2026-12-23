import { useState, type ReactNode } from "react";
import { cn } from "../../lib/utils";


type Posicao = "top" | "bottom" | "left" | "right";

const POSICAO: Record<Posicao, string> = {
  top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
  bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
  left: "right-full top-1/2 -translate-y-1/2 mr-3",
  right: "left-full top-1/2 -translate-y-1/2 ml-3",
};

export interface TooltipProps {
  /** O texto da pastilha. Nunca a única fonte da informação. */
  label: string;
  position?: Posicao;
  children: ReactNode;
  className?: string;
}

export function Tooltip({
  label,
  position = "top",
  children,
  className,
}: TooltipProps) {
  const [aberta, setAberta] = useState(false);

  return (
    <span
      // `onFocus`/`onBlur` e não só o ponteiro: quem navega por teclado alcança
      // o disparador e precisa ver a dica pelo mesmo motivo que quem passa o
      // mouse. O original já fazia isso, e é o que o mantém utilizável.
      onMouseEnter={() => setAberta(true)}
      onMouseLeave={() => setAberta(false)}
      onFocus={() => setAberta(true)}
      onBlur={() => setAberta(false)}
      className={cn("relative inline-flex", className)}
    >
      {children}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute z-[60] whitespace-nowrap rounded-lg px-2.5 py-1.5",
          "text-xs font-medium shadow-lg transition-opacity duration-150",
          "bg-[var(--color-slate-900)] text-[var(--color-white)]",
          POSICAO[position],
          aberta ? "opacity-100" : "opacity-0",
        )}
      >
        {label}
      </span>
    </span>
  );
}
