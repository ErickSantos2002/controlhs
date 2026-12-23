import { useState } from "react";
import type { HTMLAttributes, ImgHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

type Size = "xs" | "sm" | "md" | "lg";

const sizeClasses: Record<Size, string> = {
  xs: "w-6 h-6 text-xs",
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-12 h-12 text-base",
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join("");
}

const COLORS = [
  "bg-primary-100 text-primary-700",
  "bg-info-50 text-info-700",
  "bg-warning-50 text-warning-700",
  "bg-danger-50 text-danger-700",
  "bg-success-50 text-success-700",
  "bg-surface-elevated text-conteudo-muted",
];

function colorFromName(name: string): string {
  const sum = name.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return COLORS[sum % COLORS.length];
}

export interface AvatarProps
  extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  name: string;
  src?: string;
  size?: Size;
}

export function Avatar({
  name,
  src,
  size = "md",
  className,
  ...props
}: AvatarProps) {
  // Guarda QUAL endereço falhou, e não um "falhou" solto: a mesma URL
  // quebrada não volta a ser tentada (nada de laço de onError), e uma URL
  // nova — outra foto, ou o link renovado — é tentada normalmente.
  const [srcQueFalhou, setSrcQueFalhou] = useState<string | null>(null);

  if (src && src !== srcQueFalhou) {
    return (
      <img
        src={src}
        alt={name}
        className={cn(
          "rounded-full object-cover",
          sizeClasses[size],
          className,
        )}
        {...(props as ImgHTMLAttributes<HTMLImageElement>)}
        onError={() => setSrcQueFalhou(src)}
      />
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full font-semibold select-none",
        sizeClasses[size],
        colorFromName(name),
        className,
      )}
      title={name}
      {...props}
    >
      {getInitials(name)}
    </span>
  );
}
