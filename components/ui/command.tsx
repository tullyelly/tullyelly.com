"use client";

import * as React from "react";
import { Command as CommandPrimitive } from "cmdk";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { SearchField } from "./SearchField";
import { cn } from "@/lib/utils";
import { useTopAnchor } from "@/components/hooks/useTopAnchor";

const DIALOG_MARGIN = 16;

export const Command = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive>
>(({ className, ...props }, ref) => (
  <CommandPrimitive
    ref={ref}
    className={cn(
      "flex h-full w-full flex-col overflow-hidden rounded-2xl p-3 sm:p-4",
      className,
    )}
    {...props}
  />
));
Command.displayName = "Command";

type CommandDialogProps = {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  children: React.ReactNode;
  className?: string;
  onCloseAutoFocus?: React.ComponentPropsWithoutRef<
    typeof DialogPrimitive.Content
  >["onCloseAutoFocus"];
};

export function CommandDialog({
  open,
  onOpenChange,
  children,
  className,
  onCloseAutoFocus,
}: CommandDialogProps) {
  const contentRef = React.useRef<HTMLDivElement>(null);
  const anchor = useTopAnchor();
  const [viewport, setViewport] = React.useState<{
    top: number;
    height: number;
  }>();
  React.useLayoutEffect(() => {
    const view = window.visualViewport;
    if (!view || !open) return;
    const update = () =>
      setViewport({ top: view.offsetTop, height: view.height });
    update();
    view.addEventListener("resize", update);
    view.addEventListener("scroll", update);
    return () => {
      view.removeEventListener("resize", update);
      view.removeEventListener("scroll", update);
    };
  }, [open]);
  const topPx = Math.max(
    viewport?.top ?? 0,
    viewport && viewport.height < 340 ? 4 : anchor,
  );

  React.useEffect(() => {
    if (!open) return;

    const allowInside = (target: EventTarget | null) =>
      !!(
        contentRef.current &&
        target instanceof Node &&
        contentRef.current.contains(target)
      );

    const stopWheel = (event: WheelEvent) => {
      if (!allowInside(event.target)) event.preventDefault();
    };
    const stopTouch = (event: TouchEvent) => {
      if (!allowInside(event.target)) event.preventDefault();
    };
    const stopKeys = (event: KeyboardEvent) => {
      const focusInside = contentRef.current?.contains(
        document.activeElement ?? null,
      );
      const scrollKeys = new Set([
        " ",
        "PageUp",
        "PageDown",
        "Home",
        "End",
        "ArrowUp",
        "ArrowDown",
      ]);
      if (!focusInside && scrollKeys.has(event.key)) event.preventDefault();
    };

    window.addEventListener("wheel", stopWheel, {
      passive: false,
      capture: true,
    });
    window.addEventListener("touchmove", stopTouch, {
      passive: false,
      capture: true,
    });
    window.addEventListener("keydown", stopKeys, true);

    return () => {
      window.removeEventListener("wheel", stopWheel, true);
      window.removeEventListener("touchmove", stopTouch, true);
      window.removeEventListener("keydown", stopKeys, true);
    };
  }, [open]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <DialogPrimitive.Portal>
        <div
          aria-hidden
          data-overlay-layer
          className="pointer-events-none fixed inset-0 z-[398] bg-black/15"
          style={{ top: Math.max(topPx - 8, 0) }}
        />
        <DialogPrimitive.Content
          asChild
          onCloseAutoFocus={onCloseAutoFocus}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            contentRef.current
              ?.querySelector<HTMLInputElement>("[cmdk-input]")
              ?.focus();
          }}
        >
          <div
            ref={contentRef}
            role="dialog"
            data-overlay-root
            className={cn(
              "fixed z-[399] p-0",
              "rounded-2xl border border-[color:var(--border-subtle)]",
              "shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)]",
              "bg-[var(--surface)] text-[var(--text)]",
              "opacity-0 data-[state=open]:opacity-100 transition-opacity duration-120",
              className,
            )}
            style={{
              boxSizing: "border-box",
              top: topPx,
              maxHeight: viewport
                ? viewport.height + viewport.top - topPx - 8
                : `calc(100dvh - ${topPx + 8}px)`,
              left: "50%",
              right: "auto",
              bottom: "auto",
              transform: "translateX(-50%)",
              width: `calc(100vw - ${DIALOG_MARGIN * 2}px)`,
              maxWidth: "680px",
              pointerEvents: open ? "auto" : "none",
            }}
          >
            <DialogPrimitive.Title asChild>
              <VisuallyHidden>Search command menu</VisuallyHidden>
            </DialogPrimitive.Title>
            <DialogPrimitive.Description asChild>
              <VisuallyHidden>
                Type to search. Use arrow keys to navigate. Press Enter to open.
                Press Escape to close.
              </VisuallyHidden>
            </DialogPrimitive.Description>
            {children}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function CommandInput(
  props: React.ComponentProps<typeof CommandPrimitive.Input>,
) {
  return (
    <SearchField
      value={props.value ?? ""}
      onClear={() => props.onValueChange?.("")}
    >
      <CommandPrimitive.Input {...props} />
    </SearchField>
  );
}

export function CommandList({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      className={cn(
        "max-h-[55vh] overflow-auto bg-[var(--surface)] px-1 pb-1",
        className,
      )}
      {...props}
    />
  );
}

export const CommandEmpty = (
  props: React.ComponentProps<typeof CommandPrimitive.Empty>,
) => (
  <CommandPrimitive.Empty
    {...props}
    className={cn("px-3 py-4 text-sm text-[var(--muted)]", props.className)}
  />
);

export const CommandGroup = (
  props: React.ComponentProps<typeof CommandPrimitive.Group>,
) => (
  <CommandPrimitive.Group
    {...props}
    className={cn(
      "mb-1.5",
      "[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1",
      "[&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold",
      "[&_[cmdk-group-heading]]:text-[var(--bucks-green)] [&_[cmdk-group-heading]]:tracking-wide",
      props.className,
    )}
  />
);

export const CommandItem = (
  props: React.ComponentProps<typeof CommandPrimitive.Item>,
) => (
  <CommandPrimitive.Item
    {...props}
    className={cn(
      "flex min-h-11 items-center rounded-lg px-2.5 py-1.5 text-[var(--text)]",
      "relative transition-colors",
      "cursor-pointer hover:bg-black/5 data-[selected=true]:bg-[color-mix(in_srgb,var(--cream)_60%,white)]",
      "data-[selected=true]:shadow-[inset_3px_0_var(--bucks-green)] forced-colors:data-[selected=true]:outline-2 forced-colors:-outline-offset-2 motion-reduce:transition-none",
      props.className,
    )}
  />
);

export const CommandSeparator = (
  props: React.ComponentProps<typeof CommandPrimitive.Separator>,
) => (
  <CommandPrimitive.Separator
    {...props}
    className={cn("my-1 h-px bg-black/10 dark:bg-white/10", props.className)}
  />
);

export const CommandShortcut = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) => (
  <span
    className={cn(
      "ml-auto text-xs tracking-widest text-[var(--muted)]",
      className,
    )}
    {...props}
  />
);
CommandShortcut.displayName = "CommandShortcut";
