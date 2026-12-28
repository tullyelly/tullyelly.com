"use client";
import Link from "next/link";
import type { Route } from "next";
import {
  safeDirectoryReturn,
  withDirectoryReturn,
} from "@/lib/directory-state";
import { useDirectorySearch } from "./useDirectoryField";

export default function OverviewProfileLink({
  directory,
  href,
  children,
  className = "link-blue font-semibold",
}: {
  directory: string;
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  const search = useDirectorySearch();
  const source = safeDirectoryReturn(directory + search, directory);
  return (
    <Link
      className={className}
      href={
        (source === directory
          ? href
          : withDirectoryReturn(href, source)) as Route
      }
    >
      {children}
    </Link>
  );
}
