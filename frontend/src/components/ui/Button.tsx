import React from "react";
import { Loader2 } from "lucide-react";

type Variant = "primary" | "violet" | "secondary" | "ghost" | "danger";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
  icon?: React.ReactNode;
}

const variantStyles: Record<Variant, string> = {
  primary:
    "bg-gradient-to-r from-electric-600 to-electric-500 hover:from-electric-500 hover:to-electric-400 text-white shadow-glow border border-electric-400/30",
  violet:
    "bg-gradient-to-r from-violet-600 to-electric-600 hover:from-violet-500 hover:to-electric-500 text-white shadow-glow-violet border border-violet-400/30",
  secondary:
    "bg-white/5 hover:bg-white/10 text-slate-100 border border-white/15",
  ghost:
    "bg-transparent hover:bg-white/5 text-slate-300 hover:text-white border border-transparent",
  danger:
    "bg-rose-600/90 hover:bg-rose-500 text-white border border-rose-400/30",
};

export function Button({
  variant = "primary",
  loading = false,
  icon,
  children,
  className = "",
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-base transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] ${variantStyles[variant]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : icon}
      <span>{children}</span>
    </button>
  );
}
