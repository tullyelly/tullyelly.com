"use client";
import { useState } from "react";
import type { ExportScope } from "./export";
import { action } from "./Plots";
export function Downloads(source: ExportScope) {
  const [message, setMessage] = useState("");
  async function save(button: HTMLButtonElement, format: "CSV" | "PNG") {
    const root = button.closest<HTMLElement>("[data-chart-body]");
    if (!root) return;
    try {
      setMessage("Preparing " + format);
      const { download } = await import("./export");
      await download(root, source, format);
      setMessage(format + " ready");
    } catch {
      setMessage("Download unavailable. Try again.");
    }
  }
  return (
    <details>
      <summary className={action + " cursor-pointer"}>Download</summary>
      <div className="flex flex-wrap gap-2 py-2">
        {(["CSV", "PNG"] as const).map((format) => (
          <button
            key={format}
            type="button"
            className={action}
            onClick={(e) => save(e.currentTarget, format)}
          >
            {format}
          </button>
        ))}
      </div>
      <span aria-live="polite">{message}</span>
    </details>
  );
}
