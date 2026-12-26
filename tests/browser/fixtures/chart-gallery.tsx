import { useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ReferenceDot,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/ui/Card";
import SectionHeader from "@/components/layout/SectionHeader";
import * as Dialog from "@ui/dialog";
import {
  archive,
  baseball,
  bucks,
  category,
  count,
  giannis,
  squad,
  tags,
  trades,
  weeks,
  type Point,
} from "./gallery-data";
import Downloads from "./gallery-downloads";
import "./chart-gallery.css";

const green = "var(--green)",
  blue = "var(--blue)";
type Mode = "Cards" | "Rank" | "Chronicles" | "Views" | "Trades";
type Series = "Sent" | "Received" | "Both";

function Frame({
  title,
  scope,
  children,
}: {
  title: string;
  scope: string;
  children: (large: boolean, toggle: ReactNode, show: boolean) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [show, setShow] = useState(false);
  function body(large: boolean) {
    return (
      <div className="stack">
        <div className="tools justify-between">
          {large ? (
            <Dialog.Title asChild>
              <h3>{title}</h3>
            </Dialog.Title>
          ) : (
            <h3>{title}</h3>
          )}
          {large ? (
            <Dialog.Close>Close ×</Dialog.Close>
          ) : (
            <Dialog.Trigger aria-label={`Expand ${title}`}>
              Expand ↗
            </Dialog.Trigger>
          )}
        </div>
        {large ? (
          <Dialog.Description className="note">{scope}</Dialog.Description>
        ) : (
          <p className="note">{scope}</p>
        )}
        {children(
          large,
          <button aria-expanded={show} onClick={() => setShow(!show)}>
            {show ? "Hide data" : "View data"}
          </button>,
          show,
        )}
      </div>
    );
  }
  return (
    <Card as="article" className="min-w-0" aria-label={title}>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        {body(false)}
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/60" />
          <Dialog.PrimitiveContent className="gallery panel">
            {body(true)}
          </Dialog.PrimitiveContent>
        </Dialog.Portal>
      </Dialog.Root>
    </Card>
  );
}
function Choice<T extends string>({
  items,
  value,
  change,
}: {
  items: readonly T[];
  value: T;
  change: (v: T) => void;
}) {
  return (
    <div className="tools">
      {items.map((v) => (
        <button key={v} aria-pressed={value === v} onClick={() => change(v)}>
          {v}
        </button>
      ))}
    </div>
  );
}

function exact(p: Point, mode: Mode, series: Series) {
  if (mode === "Rank") return p.rank == null ? "Rank unrecorded" : "#" + p.rank;
  if (p.oversized) return count(BigInt(p.oversized)) + " views · " + p.reason;
  if (p.value === null) return p.reason ?? "Unavailable";
  if (mode === "Trades" && p.trades) {
    const line = (verb: string, n: number, t: number) =>
      `${verb} ${n} cards in ${t} trade${t === 1 ? "" : "s"}`;
    return [
      series !== "Received" && line("Sent", p.value, p.trades[0]),
      series !== "Sent" && line("Received", p.received!, p.trades[1]),
    ]
      .filter(Boolean)
      .join(" · ");
  }
  return count(p.value) + " " + mode.toLowerCase();
}
function total(rows: Point[]) {
  const verified = rows.filter((p) => p.value !== null);
  return (
    count(verified.reduce((n, p) => n + p.value!, 0)) +
    ` views · ${verified.length} of ${rows.length} days plotted`
  );
}
function summary(rows: Point[], mode: Mode, series: Series) {
  if (mode === "Views") return total(rows);
  if (mode === "Chronicles")
    return (
      rows.slice(0, -1).reduce((n, p) => n + p.value!, 0) +
      " Chronicles in nine full weeks. Current week excluded."
    );
  if (mode === "Trades")
    return (
      [
        series !== "Received" &&
          rows.reduce((n, p) => n + p.value!, 0) + " sent",
        series !== "Sent" &&
          rows.reduce((n, p) => n + p.received!, 0) + " received",
      ]
        .filter(Boolean)
        .join(" · ") + " over ten days"
    );
  const end = rows.at(-1)!,
    prior = rows.at(-2)!;
  if (mode === "Rank")
    return end.rank === prior.rank
      ? `Held #${end.rank} at the last two snapshots`
      : `Up ${prior.rank! - end.rank!} places since ${prior.label}`;
  return `+${count(end.value! - prior.value!)} since ${prior.label} · +${count(end.value! - rows[0].value!)} overall`;
}

function History({
  title,
  scope,
  points,
  initial = "Cards",
  compact = false,
}: {
  title: string;
  scope: string;
  points: Point[];
  initial?: Mode;
  compact?: boolean;
}) {
  const [mode, setMode] = useState(initial);
  const [equal, setEqual] = useState(false);
  const [series, setSeries] = useState<Series>("Both");
  const [days, setDays] = useState(points.length);
  const [compare, setCompare] = useState(false);
  const [selection, select] = useState<number>();
  const rows = points.slice(-days);
  const rank = mode === "Rank",
    traffic = mode === "Trades",
    dense = mode === "Views";
  const selected = selection ?? (traffic ? 5 : days - 1);
  const current = rows[selected];
  const data = rows.map((p, i) => ({
    ...p,
    x: equal ? i : p.day,
    y: rank ? p.rank : p.value,
  }));
  const x = data[selected].x;
  const dirty =
    selection !== undefined ||
    equal ||
    mode !== initial ||
    series !== "Both" ||
    days !== points.length ||
    compare;
  const heading = traffic
    ? "Cards traded"
    : rank
      ? "TCDb rank · #1 best"
      : mode;
  const range = rows[0].label + " – " + rows.at(-1)!.label;
  const summaryText = summary(rows, mode, series);
  return (
    <Frame title={title} scope={scope}>
      {(large, toggle, show) => {
        const small = compact && !large;
        const worstRank = Math.max(2, ...data.map((p) => p.rank ?? 1));
        const height = small ? 96 : large ? 320 : 210;
        const left = small ? 10 : 50;
        const last = data.at(-1)!;
        return (
          <>
            {initial === "Cards" && (
              <Choice
                items={["Cards", "Rank"] as const}
                value={rank ? "Rank" : "Cards"}
                change={setMode}
              />
            )}
            {points === giannis && (
              <Choice
                items={["Elapsed time", "Equal spacing"]}
                value={equal ? "Equal spacing" : "Elapsed time"}
                change={(v) => setEqual(v === "Equal spacing")}
              />
            )}
            {traffic && (
              <>
                <Choice
                  items={["Both", "Sent", "Received"] as const}
                  value={series}
                  change={setSeries}
                />
                <div className="tools note">
                  {series !== "Received" && <span>━━ Sent</span>}
                  {series !== "Sent" && (
                    <span className="badge">┄┄ Received</span>
                  )}{" "}
                  · Chronicle {points[5].label}
                </div>
              </>
            )}
            {dense && (
              <div className="tools">
                <select
                  aria-label="Date range"
                  value={days}
                  onChange={(e) => {
                    setDays(Number(e.target.value));
                    select(undefined);
                    setCompare(false);
                  }}
                >
                  {[points.length, 30, 7].map((n) => (
                    <option key={n} value={n}>
                      {n} days
                    </option>
                  ))}
                </select>
                {days * 2 <= points.length && (
                  <button
                    aria-pressed={compare}
                    onClick={() => setCompare(!compare)}
                  >
                    Compare previous
                  </button>
                )}
              </div>
            )}
            <div>
              <div className="kicker">
                {initial === "Cards"
                  ? rank
                    ? "Latest rank · #1 best"
                    : "Latest snapshot"
                  : heading}
              </div>
              {initial === "Cards" && (
                <>
                  <div className="stat">
                    {exact(rows.at(-1)!, mode, series)}
                  </div>
                  <div className="note">{rows.at(-1)!.label}</div>
                </>
              )}
              <p className="badge">{summaryText}</p>
              {compare && (
                <p>
                  Previous · {points.at(-days * 2)!.label} –{" "}
                  {points.at(-days - 1)!.label} ·{" "}
                  {total(points.slice(-days * 2, -days))}
                </p>
              )}
            </div>
            <div>
              <div
                aria-hidden="true"
                className="plot"
                style={{ height }}
                onClick={(e) => {
                  const box = e.currentTarget.getBoundingClientRect();
                  const target =
                    data[0].x +
                    ((e.clientX - box.left - left) / (box.width - left - 10)) *
                      (last.x - data[0].x);
                  select(
                    data.reduce(
                      (best, p, i) =>
                        Math.abs(p.x - target) < Math.abs(data[best].x - target)
                          ? i
                          : best,
                      0,
                    ),
                  );
                }}
              >
                <ResponsiveContainer width="100%" height={height}>
                  <LineChart
                    data={data}
                    accessibilityLayer={false}
                    margin={{
                      left: small ? 10 : 0,
                      right: 10,
                      top: 12,
                      bottom: 10,
                    }}
                  >
                    {!small && (
                      <CartesianGrid vertical={false} stroke="var(--cream)" />
                    )}
                    <XAxis
                      hide
                      dataKey="x"
                      type="number"
                      domain={["dataMin", "dataMax"]}
                    />
                    <YAxis
                      hide={small}
                      width={50}
                      reversed={rank}
                      domain={
                        rank
                          ? [1, worstRank]
                          : initial === "Cards"
                            ? ["auto", "auto"]
                            : [0, "auto"]
                      }
                      allowDecimals={false}
                      tickCount={rank ? Math.min(5, worstRank) : 5}
                      tickFormatter={(v) => (rank ? "#" + v : count(v))}
                      tick={{ fontSize: 12, fill: green }}
                      axisLine={false}
                      tickLine={false}
                    />
                    {traffic && (
                      <ReferenceLine
                        x={points[5].day}
                        stroke={green}
                        strokeDasharray="2 3"
                      />
                    )}
                    {!small && (
                      <ReferenceLine x={x} stroke={blue} strokeOpacity={0.6} />
                    )}
                    {(["y", "received"] as const).map((key) => {
                      const second = key === "received";
                      if (
                        second
                          ? !traffic || series === "Sent"
                          : series === "Received"
                      )
                        return null;
                      const stroke = second ? blue : green;
                      return (
                        <Line
                          key={key}
                          dataKey={key}
                          stroke={stroke}
                          strokeWidth={dense ? 2 : 2.75}
                          strokeDasharray={second ? "6 4" : undefined}
                          isAnimationActive={false}
                          dot={{
                            r: dense ? (days > 100 ? 1 : 2) : 4,
                            fill: "white",
                            strokeWidth: 2,
                          }}
                        />
                      );
                    })}
                    {series !== "Received" && data[selected].y != null && (
                      <ReferenceDot
                        zIndex={1000}
                        x={x}
                        y={data[selected].y!}
                        r={7}
                        fill={green}
                        stroke="white"
                        strokeWidth={2}
                      />
                    )}
                    {traffic && series !== "Sent" && (
                      <ReferenceDot
                        zIndex={1000}
                        x={x}
                        y={current.received!}
                        r={7}
                        fill={blue}
                        stroke="white"
                        strokeWidth={2}
                      />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="tools justify-between note">
                <span>{rows[0].label.split(" to ")[0]}</span>
                <span>{last.label.split(" to ").at(-1)?.split(" (")[0]}</span>
              </div>
            </div>
            {points === giannis && (
              <p className="note">
                {equal
                  ? "Review only. Each snapshot gets the same space."
                  : "197 days to the second snapshot. Just eight to the third."}
              </p>
            )}
            {(!small || selection !== undefined) && (
              <div>
                <div className="readout" role="status">
                  <div>
                    {initial === "Cards" ? "Selected · " : ""}
                    {current.label}
                    {traffic && selected === 5 ? " · Chronicle" : ""}
                  </div>
                  <strong>{exact(current, mode, series)}</strong>
                </div>
                <div className="inspect">
                  <button
                    aria-label="Previous observation"
                    onClick={() => select(Math.max(0, selected - 1))}
                  >
                    ←
                  </button>
                  <input
                    type="range"
                    aria-label={title + " observation"}
                    min={0}
                    max={days - 1}
                    value={selected}
                    aria-valuetext={
                      current.label + " · " + exact(current, mode, series)
                    }
                    onChange={(e) => select(Number(e.target.value))}
                  />
                  <button
                    aria-label="Next observation"
                    onClick={() => select(Math.min(days - 1, selected + 1))}
                  >
                    →
                  </button>
                </div>
              </div>
            )}
            <div className="tools foot">
              {toggle}
              {dirty && (
                <button
                  onClick={() => {
                    select(undefined);
                    setEqual(false);
                    setMode(initial);
                    setSeries("Both");
                    setDays(points.length);
                    setCompare(false);
                  }}
                >
                  Reset
                </button>
              )}
              {dense && <Downloads rows={rows} title={title} range={range} />}
            </div>
            {show && (
              <Data
                title={title}
                rows={rows.map((p) => [p.label, exact(p, mode, series)])}
                unit={heading}
              />
            )}
          </>
        );
      }}
    </Frame>
  );
}

function Data({
  title,
  rows,
  unit,
}: {
  title: string;
  rows: string[][];
  unit: string;
}) {
  return (
    <div
      className="max-h-80 overflow-auto"
      tabIndex={0}
      role="region"
      aria-label={title + " data"}
    >
      <table>
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">
              {unit === "Mentions" || unit === "Comments" ? "Name" : "Date"}
            </th>
            <th scope="col">{unit}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, value]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Comparison({ people = false }: { people?: boolean }) {
  const rows = people ? tags : squad;
  const title = people ? "Most tagged Homies" : "Squad commentary";
  const unit = people ? "Mentions" : "Comments";
  const [index, setIndex] = useState(0);
  const [name, value, posts] = rows[index];
  return (
    <Frame
      title={title}
      scope={
        people
          ? "Top ten across all published Chronicles, regardless of directory filters."
          : "Comments by identity · six contributors"
      }
    >
      {(_, toggle, show) => (
        <>
          <div className="readout" role="status">
            <strong>{name}</strong> · {value} {unit.toLowerCase()}
            {posts && " across " + posts + " Chronicles"}
          </div>
          <div>
            {rows.map(([name, n], i) => (
              <button
                key={name}
                className="datum"
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
              >
                <span>{name}</span>
                <strong>{n}</strong>
                <div aria-hidden="true" style={{ height: 10 }}>
                  <ResponsiveContainer width="100%" height={10}>
                    <BarChart
                      accessibilityLayer={false}
                      layout="vertical"
                      data={[{ n }]}
                      margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
                    >
                      <XAxis type="number" domain={[0, rows[0][1]]} hide />
                      <YAxis type="category" hide />
                      <Bar
                        dataKey="n"
                        fill={index === i ? blue : green}
                        radius={4}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </button>
            ))}
          </div>
          {toggle}
          {show && (
            <Data
              title={title}
              unit={unit}
              rows={rows.map(([name, n, c]) => [
                name,
                String(n) + (c ? " in " + c + " Chronicles" : ""),
              ])}
            />
          )}
        </>
      )}
    </Frame>
  );
}
const publicDays = archive(90),
  ownerDays = archive(366);
const sections = ["Collections", "People", "Activity", "Traffic", "States"];
export default function Gallery() {
  return (
    <main className="gallery" id="page-main">
      <header className="intro">
        <div className="kicker">tullyelly.com · Chart gallery</div>
        <h1>From the binder to the box score</h1>
        <p>
          Explore sample data. Tap a point or use the slider and arrow keys to
          read the numbers.
        </p>
        <nav aria-label="Chart families">
          {sections.map((s) => (
            <a key={s} href={"#" + s}>
              {s}
            </a>
          ))}
        </nav>
      </header>
      <section id="Collections">
        <SectionHeader
          eyebrow="01 · CardAttack"
          title="Collection snapshots"
          description="Each dot is a measurement. Switch to rank to see the best positions at the top."
        />
        <div className="cards">
          <History
            title="Giannis Antetokounmpo"
            scope="Homie · Basketball · 12 snapshots"
            points={giannis}
          />
          <div className="stack">
            <History
              title="Basketball"
              scope="Category · Eight snapshots"
              points={category}
              initial="Cards"
            />
            <Card accent="cream-city-cream">
              <div className="kicker">Set Collector</div>🏀 2007–08 Topps · 88
              of 110 · 80%{" "}
              <span
                role="progressbar"
                aria-label="Set completion"
                aria-valuenow={80}
                className="inline-flex h-1.5 w-24 rounded-full bg-[var(--collector-progress-track)]"
              >
                <span
                  className="h-full w-4/5 rounded-full"
                  style={{
                    backgroundColor:
                      "hsl(96 var(--collector-progress-saturation) var(--collector-progress-lightness))",
                  }}
                />
              </span>
            </Card>
          </div>
          <History
            title="Milwaukee · Basketball"
            scope="Clan · Compact history"
            points={bucks}
            compact
          />
          <Card className="stack">
            <h3>Milwaukee · Baseball</h3>
            <p>Clan · One snapshot</p>
            <div className="stat">{exact(baseball[0], "Cards", "Both")}</div>
            <p>
              {baseball[0].label} · Rank #{baseball[0].rank}
            </p>
            <p>Change will appear after the next measurement.</p>
          </Card>
        </div>
      </section>
      <section id="People">
        <SectionHeader
          eyebrow="02 · CardAttack & Uncle Jimmy"
          title="Names behind the numbers"
        />
        <div className="cards">
          <Comparison people />
          <Comparison />
        </div>
      </section>
      <section id="Activity">
        <SectionHeader eyebrow="03 · Shaolin" title="Chronicles & trades" />
        <div className="cards">
          <History
            title="CardAttack activity"
            scope="Published Chronicles · Monday weeks · Chicago"
            points={weeks}
            initial="Chronicles"
          />
          <History
            title="TCDb card traffic"
            scope="Cards by day · Ten days around a Chronicle"
            points={trades}
            initial="Trades"
          />
        </div>
      </section>
      <section id="Traffic">
        <SectionHeader
          eyebrow="04 · Advanced"
          title="Archived traffic"
          description="Gaps mark days we cannot plot. Choose a shorter range to compare equal periods."
        />
        <div className="cards">
          <History
            title="Public views"
            scope="Sample public archive · UTC days"
            points={publicDays}
            initial="Views"
          />
          <History
            title="Owner report"
            scope="Synthetic private example · UTC days"
            points={ownerDays}
            initial="Views"
          />
        </div>
      </section>
      <section id="States">
        <SectionHeader
          eyebrow="05 · Data quality"
          title="When there’s no trend"
        />
        <div className="cards">
          {[
            "Loading measurements…",
            "No snapshots yet",
            "0 views · Verified Dec 25, 2026",
            "Dec 26, 2026 · Unverified",
            "Measurements unavailable. Try again later.",
          ].map((s, i) => (
            <Card key={s} aria-busy={i === 0} accent="cream-city-cream">
              {s}
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
