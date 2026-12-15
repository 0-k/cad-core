import * as React from "react";
import { cn } from "../../lib/utils";

/** Native select styled like shadcn Input — lightweight for dense CAD panels. */
export const SelectNative = React.forwardRef<
  HTMLSelectElement,
  React.ComponentProps<"select">
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-8 w-full rounded-md border border-[var(--line)] bg-white px-2.5 py-1 text-sm text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
SelectNative.displayName = "SelectNative";
