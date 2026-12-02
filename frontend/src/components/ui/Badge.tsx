import React from "react";

type BadgeTone = "blue" | "violet" | "emerald" | "amber" | "rose" | "slate";

const toneStyles: Record<BadgeTone, string> = {
  blue: "bg-electric-500/15 text-electric-400 border-electric-500/30",
  violet: "bg-violet-500/15 text-violet-400 border-violet-500/30",
  emerald: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  amber: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  rose: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  slate: "bg-white/10 text-slate-300 border-white/15",
};

export function Badge({
  children,
  tone = "blue",
  className = "",
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold tracking-wide uppercase border ${toneStyles[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
