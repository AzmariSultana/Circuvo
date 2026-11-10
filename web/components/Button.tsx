import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive";
type ButtonSize = "sm" | "md" | "lg" | "xl";

interface SharedButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
  children?: React.ReactNode;
  href?: string;
}

export type ButtonProps = SharedButtonProps &
  Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement> & React.AnchorHTMLAttributes<HTMLAnchorElement>,
    "className" | "color" | "href"
  >;

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-[48px] px-4 text-[14px] gap-1.5",
  md: "min-h-[48px] px-5 text-body-sm gap-2",
  lg: "min-h-[48px] px-6 text-body gap-2",
  xl: "h-14 px-6 text-body-lg gap-2 font-semibold",
};

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-primary-700 text-neutral-0 hover:bg-primary-800 active:bg-primary-900",
  secondary:
    "bg-neutral-0 text-neutral-900 border border-neutral-800 hover:bg-neutral-50 active:bg-neutral-100",
  ghost: "bg-transparent text-primary-700 hover:bg-primary-50 active:bg-primary-100",
  destructive:
    "bg-neutral-0 text-error-700 border border-error-500 hover:bg-error-50 active:bg-error-50",
};

const disabledClasses = "bg-neutral-200 text-neutral-600 border-transparent cursor-not-allowed pointer-events-none";

const baseClasses =
  "inline-flex items-center justify-center rounded-md transition-colors " +
  "focus-visible:outline-none focus-visible:shadow-focus";

export const Button = React.forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps>(
  ({ variant = "primary", size = "md", fullWidth, className, children, href, ...rest }, ref) => {
    const isDisabled = Boolean((rest as { disabled?: boolean }).disabled);

    const classes = cn(
      baseClasses,
      sizeClasses[size],
      isDisabled ? disabledClasses : variantClasses[variant],
      fullWidth && "w-full",
      className
    );

    if (href !== undefined) {
      const { disabled: _disabled, ...anchorRest } = rest as React.AnchorHTMLAttributes<HTMLAnchorElement> & {
        disabled?: boolean;
      };

      if (isDisabled) {
        return (
          <a
            ref={ref as React.Ref<HTMLAnchorElement>}
            aria-disabled="true"
            tabIndex={-1}
            className={classes}
            {...anchorRest}
          >
            {children}
          </a>
        );
      }

      const isExternal = href.startsWith("http://") || href.startsWith("https://");

      if (isExternal) {
        return (
          <a
            ref={ref as React.Ref<HTMLAnchorElement>}
            href={href}
            className={classes}
            {...anchorRest}
          >
            {children}
          </a>
        );
      }

      return (
        <Link
          ref={ref as React.Ref<HTMLAnchorElement>}
          href={href}
          className={classes}
          {...anchorRest}
        >
          {children}
        </Link>
      );
    }

    const buttonRest = rest as React.ButtonHTMLAttributes<HTMLButtonElement>;
    return (
      <button
        ref={ref as React.Ref<HTMLButtonElement>}
        type={buttonRest.type ?? "button"}
        disabled={isDisabled}
        className={classes}
        {...buttonRest}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
