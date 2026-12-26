"use client";
import DirectoryReturnLink from "./DirectoryReturnLink";
import { useDirectorySearch } from "./useDirectoryField";
import { getArchiveReturnDirectory } from "@/lib/archive-return";

export default function ArchiveReturnLink({
  footer = false,
}: {
  footer?: boolean;
}) {
  const candidate = new URLSearchParams(useDirectorySearch()).get("returnTo");
  const source =
    footer && candidate?.split("?")[0] === "/theabbott/crates"
      ? { path: "/theabbott/crates", label: "Back to Crates" }
      : getArchiveReturnDirectory(candidate);
  if (footer)
    return (
      <DirectoryReturnLink
        directory={source?.path ?? "/shaolin"}
        className="link-blue"
      >
        {source?.label ?? "Chronicles"}
      </DirectoryReturnLink>
    );
  return source ? (
    <div className="mb-4">
      <DirectoryReturnLink directory={source.path} className="btn">
        {source.label}
      </DirectoryReturnLink>
    </div>
  ) : null;
}
