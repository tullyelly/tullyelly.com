"use client";

import { readVisit, saveVisit } from "@/components/nav/visit";
import { lazy, Suspense, useState, type ReactElement } from "react";
import * as Dialog from "@ui/dialog";
import { X } from "lucide-react";
import type { ImageSlide } from "@/lib/images/image-slide";
import styles from "./image-viewer.module.css";

const ImageLightbox = lazy(() => import("./ImageLightbox"));

type ImageLightboxTriggerProps = {
  slides: ImageSlide[];
  initialIndex?: number;
  galleryKey?: string;
  children: ReactElement;
};

export default function ImageLightboxTrigger({
  slides,
  initialIndex = 0,
  galleryKey,
  children,
}: ImageLightboxTriggerProps) {
  const [open, setOpen] = useState(false);

  const [resume, setResume] = useState(0);
  const key = galleryKey ? "gallery:" + galleryKey : undefined;
  if (!slides.length) return null;

  const index = Math.max(
    0,
    Math.min(key ? resume : initialIndex, slides.length - 1),
  );

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (next && key) {
          const src = readVisit(key);
          setResume(
            Math.max(
              0,
              slides.findIndex((slide) => slide.src === src),
            ),
          );
        }
        setOpen(next);
      }}
    >
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      {open && (
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} />
          <Dialog.PrimitiveContent aria-modal="true" className={styles.dialog}>
            <Dialog.Title className="sr-only">Image viewer</Dialog.Title>
            <Dialog.Description className="sr-only">
              Zoom with the zoom controls, a pinch, or a double tap. Drag to pan
              a zoomed image.
              {slides.length > 1 &&
                " Use the arrow keys or swipe to browse images when zoomed out."}
              {" Press Escape to close."}
            </Dialog.Description>
            <Suspense
              fallback={
                <div className={styles.loading}>
                  <p role="status">Loading image viewer…</p>
                  <Dialog.Close
                    aria-label="Close image viewer"
                    className={styles.loadingClose}
                  >
                    <X aria-hidden="true" size={24} />
                  </Dialog.Close>
                </div>
              }
            >
              <ImageLightbox
                slides={slides}
                index={index}
                onSlide={
                  key
                    ? (next) => {
                        const src = slides[next]?.src;
                        if (src?.startsWith("/images/")) saveVisit(key, src);
                      }
                    : undefined
                }
              />
            </Suspense>
          </Dialog.PrimitiveContent>
        </Dialog.Portal>
      )}
    </Dialog.Root>
  );
}
