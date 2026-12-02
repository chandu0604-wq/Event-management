import React from "react";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  interactive?: boolean;
}

export function Card({ children, interactive = false, className = "", ...rest }: CardProps) {
  return (
    <div
      className={`glass-card p-6 ${
        interactive ? "hover:border-electric-500/40 hover:bg-elevated/80 transition-all duration-200" : ""
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
