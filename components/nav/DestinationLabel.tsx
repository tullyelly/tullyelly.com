import type { ReactNode } from "react";

// The enclosing control exposes the hint as its description, keeping its name stable.
export function DestinationLabel({
  children,
  hint,
}: {
  children: ReactNode;
  hint?: string;
}) {
  return (
    <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
      {children}
      {hint && (
        <span
          aria-hidden="true"
          className="block text-xs font-normal leading-4 opacity-80"
        >
          {hint}
        </span>
      )}
    </span>
  );
}
