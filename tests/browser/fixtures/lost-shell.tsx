import type { ReactNode } from "react";

// Offline substitutes for the user-specific chrome, banner and breadcrumbs.
export const shouldDisableGlobalBreadcrumb = async () => true;
export default function Chrome({ children }: { children?: ReactNode }) {
  return children ?? null;
}
