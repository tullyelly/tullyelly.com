import type { ReactNode } from "react";

// The enclosing control exposes the hint as its description, keeping its name stable.
export function DestinationLabel({
  children,
  hint,
  hintId,
}: {
  children: ReactNode;
  hint?: string;
  hintId?: string;
}) {
  return (
    <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
      {children}
      {hint && (
        <span
          id={hintId}
          aria-hidden="true"
          className="block text-xs font-normal leading-4 text-[color:var(--ink)] opacity-80"
        >
          {hint}
        </span>
      )}
    </span>
  );
}
