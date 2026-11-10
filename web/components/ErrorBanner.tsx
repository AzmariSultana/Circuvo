"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ErrorBannerProps extends React.HTMLAttributes<HTMLParagraphElement> {
  children: React.ReactNode;
}

export const ErrorBanner = React.forwardRef<HTMLParagraphElement, ErrorBannerProps>(
  ({ className, children, ...rest }, ref) => {
    const innerRef = React.useRef<HTMLParagraphElement>(null);
    React.useImperativeHandle(ref, () => innerRef.current as HTMLParagraphElement);

    // Errors often render at the top of a long form while the user is at the
    // submit button — bring the message into view so the failure isn't silent.
    React.useEffect(() => {
      innerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, [children]);

    return (
      <p
        ref={innerRef}
        role="alert"
        tabIndex={-1}
        className={cn(
          "rounded-md border border-error-500 bg-error-50 p-3 text-body-sm text-error-700",
          className
        )}
        {...rest}
      >
        {children}
      </p>
    );
  }
);

ErrorBanner.displayName = "ErrorBanner";
