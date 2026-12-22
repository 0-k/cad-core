import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--accent)] text-white hover:brightness-110",
        secondary:
          "bg-[var(--panel)] text-[var(--ink)] border border-[var(--line)] hover:bg-[var(--panel-active)]",
        ghost:
          "hover:bg-black/5 text-[var(--ink)]",
        toolbar:
          "h-auto min-h-8 min-w-8 w-auto rounded-md border border-transparent bg-transparent text-inherit hover:bg-[#2e2c28] hover:border-[#4a4740] data-[active=true]:bg-[#2e2c28] data-[active=true]:border-[#4a4740] data-[active=true]:text-[#8eb6ff] whitespace-normal",
        outline:
          "border border-[var(--line)] bg-transparent hover:bg-black/5",
      },
      size: {
        default: "h-9 px-3 py-2",
        sm: "h-8 rounded-md px-2.5 text-xs",
        icon: "h-8 w-8",
        toolbar: "h-auto w-auto p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  };

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
