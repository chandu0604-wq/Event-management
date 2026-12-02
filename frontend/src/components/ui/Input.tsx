import React from "react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, id, className = "", ...rest }, ref) => {
    const inputId = id || `input-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    return (
      <div className="space-y-1.5 w-full">
        <label htmlFor={inputId} className="block text-sm font-medium text-slate-300">
          {label}
        </label>
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-surface/90 border text-base text-white placeholder:text-slate-500 transition-colors focus:outline-none focus:border-electric-400 ${
            error ? "border-rose-500/80" : "border-white/15"
          } ${className}`}
          {...rest}
        />
        {error && (
          <p role="alert" className="text-sm text-rose-400">
            {error}
          </p>
        )}
      </div>
    );
  }
);
Input.displayName = "Input";

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  children: React.ReactNode;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, id, children, className = "", ...rest }, ref) => {
    const selectId = id || `select-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    return (
      <div className="space-y-1.5 w-full">
        <label htmlFor={selectId} className="block text-sm font-medium text-slate-300">
          {label}
        </label>
        <select
          ref={ref}
          id={selectId}
          aria-invalid={Boolean(error)}
          className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-surface/90 border text-base text-white transition-colors focus:outline-none focus:border-electric-400 ${
            error ? "border-rose-500/80" : "border-white/15"
          } ${className}`}
          {...rest}
        >
          {children}
        </select>
        {error && (
          <p role="alert" className="text-sm text-rose-400">
            {error}
          </p>
        )}
      </div>
    );
  }
);
Select.displayName = "Select";

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, id, className = "", ...rest }, ref) => {
    const areaId = id || `textarea-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    return (
      <div className="space-y-1.5 w-full">
        <label htmlFor={areaId} className="block text-sm font-medium text-slate-300">
          {label}
        </label>
        <textarea
          ref={ref}
          id={areaId}
          aria-invalid={Boolean(error)}
          className={`w-full min-h-[104px] px-4 py-3 rounded-xl bg-surface/90 border text-base text-white placeholder:text-slate-500 transition-colors focus:outline-none focus:border-electric-400 ${
            error ? "border-rose-500/80" : "border-white/15"
          } ${className}`}
          {...rest}
        />
        {error && (
          <p role="alert" className="text-sm text-rose-400">
            {error}
          </p>
        )}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";
