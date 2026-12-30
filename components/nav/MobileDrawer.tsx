"use client";
import * as React from "react";
import { ArrowLeft, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { signIn, signOut, useSession } from "next-auth/react";
import {
  Sheet,
  SheetContent,
  SheetClose,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  ExploreSelection,
  useExploreMeasurement,
} from "./useExploreMeasurement";
import { sanitizeCallback } from "@/lib/auth/sanitizeCallback";
import { exploreContext, type ExploreMenu } from "@/lib/menu/explore";
import { ExplorePins } from "./ExplorePins";
import { Topics, Destinations, Shortcuts } from "./Explore";
import { useNavController } from "./NavController";
import { useCommandMenu } from "./CommandMenu";

type Props = {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  menu: ExploreMenu;
};

function Account({ close }: { close: () => void }) {
  const { data, status } = useSession();
  function callbackUrl() {
    return sanitizeCallback(window.location.href, window.location.origin);
  }
  return (
    <section className="mt-4 border-t border-[color:var(--border-subtle)] p-3 text-sm">
      <h3 className="font-semibold">Account</h3>
      {data?.user ? (
        <div className="flex flex-wrap items-center justify-between">
          <Link
            className="inline-flex min-h-11 items-center"
            href="/profile"
            onClick={close}
          >
            Profile
          </Link>
          <button
            className="min-h-11"
            onClick={() => void signOut({ callbackUrl: callbackUrl() })}
          >
            Sign out
          </button>
        </div>
      ) : (
        status === "unauthenticated" && (
          <button
            className="min-h-11"
            onClick={() =>
              void signIn("google", { callbackUrl: callbackUrl() })
            }
          >
            Sign in
          </button>
        )
      )}
    </section>
  );
}
function DrillDown({ menu, close }: { menu: ExploreMenu; close: () => void }) {
  const path = usePathname() ?? "/";
  const [selected, setSelected] = React.useState(
    exploreContext(menu, path)?.persona,
  );
  const topic = menu.sections.find((s) => s.persona === selected);
  const back = React.useRef<HTMLButtonElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const previous = React.useRef<HTMLButtonElement | null>(null);
  React.useLayoutEffect(() => {
    if (topic) back.current?.focus();
    else previous.current?.focus({ preventScroll: true });
  }, [topic]);
  return (
    <>
      <div className="flex shrink-0 items-center justify-between border-b border-[color:var(--border-subtle)] px-4 py-2">
        {topic && (
          <button
            ref={back}
            className="flex min-h-11 items-center gap-2 text-sm font-semibold"
            onClick={() => {
              previous.current =
                list.current?.querySelector<HTMLButtonElement>(
                  '[data-testid="topic-' + topic.persona + '"]',
                ) ?? null;
              setSelected(undefined);
            }}
          >
            <ArrowLeft aria-hidden className="size-4" />
            All topics
          </button>
        )}
        <SheetTitle className={topic ? "sr-only" : "text-lg font-semibold"}>
          Explore
        </SheetTitle>
        <SheetDescription className="sr-only">
          Choose a destination
        </SheetDescription>
        <SheetClose
          aria-label="Close menu"
          className="grid size-11 place-items-center rounded-full bg-[color:var(--surface-page)]"
        >
          <X aria-hidden className="size-5" />
        </SheetClose>
      </div>
      <div
        ref={list}
        hidden={!!topic}
        className="overflow-y-auto overscroll-contain p-3 pb-[max(env(safe-area-inset-bottom),24px)]"
      >
        <Shortcuts close={close} />
        <Topics menu={menu} onSelect={(s) => setSelected(s.persona)} />
        <Destinations menu={menu} close={close} />
        <Account close={close} />
      </div>
      {topic && (
        <div className="overflow-y-auto overscroll-contain p-3 pb-[max(env(safe-area-inset-bottom),24px)]">
          <h2 className="px-3 text-lg font-semibold">
            {topic.title}
            <span className="block text-sm font-normal">{topic.persona}</span>
          </h2>
          <Destinations menu={menu} topic={topic} close={close} />
        </div>
      )}
    </>
  );
}

export default function MobileDrawer({ open, onOpenChange, menu }: Props) {
  const { registerCloseHandler } = useNavController();
  const { open: search } = useCommandMenu();
  const close = React.useCallback(() => onOpenChange(false), [onOpenChange]);
  const select = useExploreMeasurement("mobile", open, search);
  const route = usePathname() + "?" + useSearchParams()?.toString();
  const last = React.useRef(route);
  React.useEffect(() => {
    if (last.current !== route || search) close();
    last.current = route;
  }, [route, search, close]);
  React.useEffect(
    () => registerCloseHandler(close),
    [registerCloseHandler, close],
  );
  React.useEffect(() => {
    if (!open) return;

    const media = window.matchMedia?.("(min-width: 1024px)");
    media?.addEventListener?.("change", close);
    return () => {
      media?.removeEventListener?.("change", close);
    };
  }, [open, close]);
  return (
    <Sheet open={open && !search} onOpenChange={onOpenChange} modal>
      <SheetContent
        side="bottom"
        id="nav-mobile-drawer"
        data-testid="nav-mobile-drawer"
        showCloseButton={false}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (!search && !document.querySelector('[data-testid="cmdk"]'))
            document
              .querySelector<HTMLElement>('[data-testid="nav-mobile-trigger"]')
              ?.focus({ preventScroll: true });
        }}
        overlayClassName="bg-black/45 backdrop-blur-sm"
        className="z-[80] flex max-h-[92dvh] flex-col gap-0 rounded-t-2xl bg-white p-0 text-[color:var(--ink)]"
      >
        <ExploreSelection.Provider value={select}>
          <ExplorePins menu={menu}>
            <DrillDown menu={menu} close={close} />
          </ExplorePins>
        </ExploreSelection.Provider>
      </SheetContent>
    </Sheet>
  );
}
