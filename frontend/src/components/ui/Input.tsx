import type { InputHTMLAttributes, ReactNode } from "react";
import { forwardRef } from "react";
import { cn } from "../../lib/utils";

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  icon?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, Props>(
  ({ className, icon, ...rest }, ref) => {
    if (!icon) {
      return (
        <input
          ref={ref}
          {...rest}
          className={cn(
            "h-11 w-full rounded-lg border border-neutral-200 bg-white px-3.5 text-sm text-neutral-900 placeholder:text-neutral-400 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10",
            className
          )}
        />
      );
    }
    return (
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-0 flex w-10 items-center justify-center text-neutral-400">
          {icon}
        </span>
        <input
          ref={ref}
          {...rest}
          className={cn(
            "h-11 w-full rounded-lg border border-neutral-200 bg-white pl-10 pr-3.5 text-sm text-neutral-900 placeholder:text-neutral-400 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10",
            className
          )}
        />
      </div>
    );
  }
);
Input.displayName = "Input"; 