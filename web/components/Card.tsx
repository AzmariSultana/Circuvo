import * as React from "react";
import { cn } from "@/lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ interactive, className, children, ...rest }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "relative rounded-2xl border border-neutral-200/60 bg-white p-5 shadow-sm transition-all duration-300 lg:p-6",
          interactive && "cursor-pointer hover:-translate-y-1 hover:border-neutral-300 hover:shadow-md hover:shadow-neutral-200/50",
          className
        )}
        {...rest}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = "Card";
