"use client";
import { Search } from "lucide-react";
import BrandHomeLink from "@/components/brand/BrandHomeLink";
import { Chronicles } from "@/components/nav/Explore";
import { useCommandMenu } from "@/components/nav/CommandMenu";
import type { ExploreMenu } from "@/lib/menu/explore";

export default function MobileHeader({
  menu,
  open,
  onOpen,
}: {
  menu: ExploreMenu;
  open: boolean;
  onOpen: () => void;
}) {
  const { open: commandOpen, setOpen } = useCommandMenu();
  return (
    <nav
      aria-label="Primary navigation"
      className="mx-auto flex min-h-14 flex-wrap items-center justify-between px-2 text-sm sm:px-4"
    >
      <BrandHomeLink className="px-1 !text-white !no-underline" />
      <Chronicles menu={menu} />
      <button
        type="button"
        aria-controls="nav-mobile-drawer"
        aria-expanded={open}
        onClick={() => {
          setOpen(false);
          onOpen();
        }}
        data-testid="nav-mobile-trigger"
        className="min-h-11 rounded-xl bg-white/15 px-2 font-semibold focus-visible:ring-2"
      >
        Explore
      </button>
      <button
        type="button"
        aria-label="Search tullyelly"
        aria-expanded={commandOpen}
        data-testid="nav-mobile-search"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/40"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Search aria-hidden className="size-5" />
      </button>
    </nav>
  );
}
