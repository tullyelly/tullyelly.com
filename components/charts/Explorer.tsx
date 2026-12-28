"use client";
import { saveVisit, useVisit } from "@/components/nav/visit";
import {
  ExpandedOverview,
  OverviewContext,
  OverviewDetails,
} from "./OverviewSelection";
import { useContext, useState, type ReactNode } from "react";
import * as Dialog from "@ui/dialog";
import { Downloads } from "./Downloads";
import { action, ChartState, ComparisonPlot, HistoryPlot } from "./Plots";
import type { Observation, Series } from "./model";

type Props = {
  /** Opt in only for public observation IDs. */
  visitKey?: string;
  title: string;
  scope: string;
  rows: Observation[];
  series: Series[];
  summary?: ReactNode;
  controls?: ReactNode;
  reset?: () => void;
  testId: string;
  dataHref?: string;
  data?: ReactNode;
  scale?: "zero" | "rank" | "extent";
  compact?: boolean;
  overview?: boolean;
  showSelectionDetails?: boolean;
  bars?: boolean;
  reference?: string;
  height?: number;
};

function Values({ row, showLink }: { row: Observation; showLink?: boolean }) {
  return (
    <>
      <strong>{row.label}</strong>
      {showLink && <> {row.selectedLink}</>}
      {row.values.map((v) => (
        <p key={v.text} className="!m-0">
          {v.text}
        </p>
      ))}
    </>
  );
}
export function Explorer({
  visitKey: standaloneKey,
  title,
  scope,
  rows,
  series,
  summary,
  controls,
  reset,
  testId,
  dataHref,
  data,
  scale,
  compact,
  overview,
  showSelectionDetails,
  bars,
  reference,
  height,
}: Props) {
  const selection = useContext(OverviewContext);
  const visitKey = selection?.visitKey ?? standaloneKey;
  const [localId, setLocalId] = useState<string>();
  const storedId = useVisit(visitKey);
  const detailsKey = visitKey ? visitKey + ":details" : undefined;
  const expanded = useVisit(detailsKey) === "true";
  const id = visitKey ? storedId : localId;
  function setId(next?: string) {
    if (!visitKey) return setLocalId(next);
    if (next === undefined || rows.some((row) => row.id === next))
      saveVisit(visitKey, next ?? "");
  }
  const [open, setOpen] = useState(false);
  if (!rows.length) return <ChartState>No observations yet.</ChartState>;
  const initial =
    rows.find((r) => r.id === reference) ??
    (bars ? rows[0] : rows[rows.length - 1]);
  const selected = rows.find((r) => r.id === id) ?? initial;
  const index = rows.indexOf(selected);
  const single = rows.length === 1;
  function body(large: boolean) {
    const preview = overview && !large;
    const small = compact && !large;
    const plot = {
      rows,
      selected,
      select: setId,
      testId: large ? undefined : testId,
    };
    return (
      <div
        data-chart-body=""
        className={
          (preview ? "gap-1 " : "gap-3 ") +
          "grid min-w-0 grid-cols-1 text-sm leading-relaxed wrap-anywhere text-[var(--green)] tabular-nums"
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {large ? (
            <Dialog.Title className="!m-0 text-xl font-semibold">
              {title}
            </Dialog.Title>
          ) : (
            <strong className="text-base">{title}</strong>
          )}
          {large ? (
            <Dialog.Close className={action}>Close ×</Dialog.Close>
          ) : (
            (!single || overview) && (
              <Dialog.Trigger
                className={action}
                aria-label={
                  preview && rows.length > 5
                    ? `All ${rows.length} · Expand ${title}`
                    : `Expand ${title}`
                }
              >
                {preview && rows.length > 5 ? `All ${rows.length}` : "Expand"} ↗
              </Dialog.Trigger>
            )
          )}
        </div>
        {large ? (
          <Dialog.Description className="!m-0">{scope}</Dialog.Description>
        ) : (
          <div className={preview ? "sr-only" : undefined}>{scope}</div>
        )}
        {controls}
        {summary && (
          <div className="font-semibold text-[var(--blue-contrast)]">
            {summary}
          </div>
        )}
        {(!single || selection || (overview && large)) &&
          (bars ? (
            <ComparisonPlot preview={preview} {...plot} />
          ) : (
            <HistoryPlot
              {...plot}
              scale={scale}
              compact={small}
              series={series}
              reference={reference}
              height={large ? 320 : height}
            />
          ))}
        {small && !single && (
          <div className="flex flex-wrap justify-between gap-1">
            <span>{rows[0].label}</span>
            <span>{rows[rows.length - 1].label}</span>
          </div>
        )}
        {selection ? (
          large ? (
            <ExpandedOverview.Provider value={true}>
              <OverviewDetails />
            </ExpandedOverview.Provider>
          ) : null
        ) : (
          <div
            aria-live="polite"
            aria-atomic="true"
            className={
              preview && !single
                ? showSelectionDetails
                  ? "text-sm [&_strong]:sr-only"
                  : "sr-only"
                : small && !single && selected === initial
                  ? "sr-only"
                  : "rounded-lg border-l-4 border-[var(--blue)] bg-[color-mix(in_srgb,var(--blue)_6%,white)] p-3"
            }
          >
            <Values row={selected} showLink={single && !(overview && large)} />
          </div>
        )}
        {!bars &&
          !single &&
          (reference ? (
            <label>
              Select a day for exact values
              <select
                className="block min-h-11 w-full min-w-0 rounded-lg border bg-white p-2"
                value={selected.id}
                onChange={(e) => setId(e.target.value)}
              >
                {rows.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="grid grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-2">
              <button
                type="button"
                className={action}
                aria-label="Previous observation"
                disabled={!index}
                onClick={() => setId(rows[index - 1].id)}
              >
                ←
              </button>
              <input
                type="range"
                className="h-11 w-full min-w-0 accent-[var(--green)] focus-visible:outline-2 focus-visible:outline-[var(--blue)]"
                min={0}
                max={rows.length - 1}
                value={index}
                aria-label={title + " observation"}
                aria-valuetext={[
                  selected.label,
                  ...selected.values.map((v) => v.text),
                ].join(" · ")}
                onChange={(e) => setId(rows[Number(e.target.value)].id)}
              />
              <button
                type="button"
                className={action}
                aria-label="Next observation"
                disabled={index === rows.length - 1}
                onClick={() => setId(rows[index + 1].id)}
              >
                →
              </button>
            </div>
          ))}
        <div
          className={
            preview ? "hidden" : "flex min-w-0 flex-wrap items-start gap-2"
          }
        >
          {(selected !== initial || reset) && (
            <button
              type="button"
              className={action}
              onClick={() => {
                setId(undefined);
                reset?.();
              }}
            >
              Reset
            </button>
          )}
          {!small &&
            (!single || overview) &&
            rows.some((r) => r.values.some((v) => v.value !== null)) && (
              <Downloads
                key={scope + series.map((s) => s.name).join("/")}
                title={title}
                scope={scope}
                rows={rows}
                series={series}
                bars={bars}
              />
            )}
          {dataHref && !large ? (
            <a className={action} href={dataHref}>
              View data
            </a>
          ) : (
            (!single || data || overview) && (
              <details
                open={detailsKey && !large ? expanded : undefined}
                onToggle={(e) => {
                  if (detailsKey && !large && expanded !== e.currentTarget.open)
                    saveVisit(detailsKey, String(e.currentTarget.open));
                }}
                className="min-w-0 flex-1 basis-32 open:basis-full"
              >
                <summary className={action + " cursor-pointer"}>
                  View data
                </summary>
                {data ?? (
                  <ol
                    aria-label={title + " data"}
                    className="!m-0 max-h-80 list-none divide-y overflow-auto !p-0"
                    tabIndex={0}
                  >
                    {rows.map((r) => (
                      <li key={r.id} className="py-2">
                        <Values row={r} />
                      </li>
                    ))}
                  </ol>
                )}
              </details>
            )
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="w-full min-w-0" data-chart={testId}>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        {body(false)}
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/60" />
          <Dialog.PrimitiveContent className="fixed inset-0 z-[101] m-auto h-fit max-h-[100dvh] w-full max-w-5xl overflow-auto overscroll-contain rounded-2xl bg-white p-4 md:p-8">
            {body(true)}
          </Dialog.PrimitiveContent>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
