import type { Observation, Series } from "./model";

export type ExportScope = {
  title: string;
  scope: string;
  rows: Observation[];
  series: Series[];
  bars?: boolean;
};
function quote(value: string) {
  const escaped = value.replaceAll('"', '""');
  return (
    '"' + (/^(?:\s*[=+@-]|[\t\r\n])/.test(value) ? "'" : "") + escaped + '"'
  );
}
export function csv({ title, scope, rows, series, bars }: ExportScope) {
  const lines = [
    [
      "Chart",
      "Scope",
      bars ? "Identity" : "Date",
      "Label",
      "Series",
      "Unit",
      "Value",
      "Status",
      "Details",
    ],
  ];
  for (const row of rows)
    row.values.forEach((reading, i) => {
      lines.push([
        title,
        scope,
        row.id,
        row.label,
        series[i].name,
        series[i].unit,
        reading.raw ?? reading.value?.toString() ?? "",
        reading.status ?? "Verified",
        reading.text,
      ]);
    });
  return lines.map((line) => line.map(quote).join(",")).join("\r\n");
}

async function renderPlot(svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const elements = svg.querySelectorAll("*");
  copy.querySelectorAll("*").forEach((el, i) => {
    const style = getComputedStyle(elements[i]);
    for (const key of ["fill", "stroke", "font-size", "font-family"])
      el.setAttribute(key, style.getPropertyValue(key));
  });
  const image = new Image();
  image.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(copy));
  await image.decode();
  return image;
}
async function png(
  root: HTMLElement,
  { title, scope, series, rows, bars }: ExportScope,
) {
  const svgs = Array.from(
    root.querySelectorAll<SVGSVGElement>(
      "[data-chart-plot] svg.recharts-surface",
    ),
  );
  if (!svgs.length || (bars && svgs.length !== rows.length))
    throw Error("Chart unavailable");
  const images = await Promise.all(svgs.map(renderPlot));
  const width = Math.max(520, ...images.map((i) => i.width + 40));
  const green = getComputedStyle(root).getPropertyValue("--green");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const legend = series
    .map((s) => (s.secondary ? "┄┄ " : "━━ ") + s.name + " (" + s.unit + ")")
    .join("   ");
  const captions = [
    title,
    scope,
    ...(bars ? [] : [rows[0].label + " to " + rows[rows.length - 1].label]),
    legend,
  ];
  function paint() {
    let y = 28;
    ctx.fillStyle = green;
    function label(text: string, bold = false) {
      ctx.font = bold ? "bold 20px sans-serif" : "16px sans-serif";
      let line = "";
      for (const word of text.split(" ")) {
        if (line && ctx.measureText(line + " " + word).width > width - 40) {
          ctx.fillText(line, 20, y, width - 40);
          y += 24;
          line = "";
        }
        line += (line ? " " : "") + word;
      }
      ctx.fillText(line, 20, y, width - 40);
      y += 26;
    }
    captions.forEach((t, i) => label(t, i === 0));
    images.forEach((image, i) => {
      if (bars) label(rows[i].label + " · " + rows[i].values[0].text);
      ctx.drawImage(image, (width - image.width) / 2, y);
      y += image.height + 28;
    });
    return y;
  }
  canvas.width = width * 2;
  canvas.height = paint() * 2;
  ctx.scale(2, 2);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, width, canvas.height);
  paint();
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject())),
  );
}
export async function download(
  root: HTMLElement,
  source: ExportScope,
  format: "CSV" | "PNG",
) {
  const blob =
    format === "CSV"
      ? new Blob([csv(source)], { type: "text/csv;charset=utf-8" })
      : await png(root, source);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = source.title + "." + format.toLowerCase();
  try {
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
}
