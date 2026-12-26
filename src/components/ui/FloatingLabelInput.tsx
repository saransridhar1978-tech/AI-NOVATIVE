"use client";

import React, { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface FloatingLabelInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  icon?: React.ReactNode;
}

export function FloatingLabelInput({
  label,
  error,
  icon,
  type = "text",
  className,
  value,
  onChange,
  ...rest
}: FloatingLabelInputProps) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === "password";
  const resolvedType = isPassword ? (showPassword ? "text" : "password") : type;
  const hasValue = value !== undefined && String(value).length > 0;
  const floated = focused || hasValue;

  return (
    <div className={cn("w-full", className)}>
      <div className="relative">
        {icon && (
          <div className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gold-400/75">
            {icon}
          </div>
        )}
        <input
          id={id}
          type={resolvedType}
          value={value}
          onChange={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder=" "
          className={cn(
            "crystal-input peer h-14 pb-2 pt-5 text-sm font-medium text-purple-100",
            icon ? "pl-11" : "pl-4",
            isPassword ? "pr-12" : "pr-4",
            error && "border-gold-500/80 border-dashed"
          )}
          {...rest}
        />
        <label
          htmlFor={id}
          className={cn(
            "pointer-events-none absolute transition-all duration-200 ease-out origin-left",
            icon ? "left-11" : "left-4",
            floated
              ? "top-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-400"
              : "top-1/2 -translate-y-1/2 text-sm text-purple-300/85"
          )}
        >
          {label}
        </label>
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-purple-300 transition-colors hover:text-gold-300"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
      {error && <p className="mt-1.5 pl-1 text-xs font-medium text-gold-300">{error}</p>}
    </div>
  );
}
