import { useState } from "react";
import type { Point } from "./gallery-data";

async function png(svg: SVGSVGElement, title: string, range: string) {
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
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(380, image.width + 20) * 2;
  canvas.height = (image.height + 90) * 2;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(
    "--green",
  );
  ctx.font = "bold 20px sans-serif";
  ctx.fillText(title + " · Daily views", 12, 27);
  ctx.font = "15px sans-serif";
  ctx.fillText(range + " UTC", 12, 55);
  ctx.drawImage(image, (canvas.width / 2 - image.width) / 2, 70);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject())),
  );
}

export default function Downloads({
  rows,
  title,
  range,
}: {
  rows: Point[];
  title: string;
  range: string;
}) {
  const [message, setMessage] = useState("");
  async function save(button: HTMLButtonElement, format: "csv" | "png") {
    try {
      const svg = button
        .closest("article,[role=dialog]")!
        .querySelector<SVGSVGElement>(".plot svg")!;
      const blob =
        format === "png"
          ? await png(svg, title, range)
          : new Blob(
              [
                [
                  "UTC date,Views,Status",
                  ...rows.map(
                    (p) =>
                      `"${p.label}",${p.value ?? p.oversized ?? ""},"${p.reason ?? "Verified"}"`,
                  ),
                ].join("\r\n"),
              ],
              { type: "text/csv" },
            );
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = title + "." + format;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      setMessage(format.toUpperCase() + " ready");
    } catch {
      setMessage("Download unavailable");
    }
  }
  return (
    <details>
      <summary className="cursor-pointer py-3">Download</summary>
      <div className="tools">
        <button onClick={(e) => save(e.currentTarget, "csv")}>CSV</button>
        <button onClick={(e) => save(e.currentTarget, "png")}>PNG</button>
        <span role="status">{message}</span>
      </div>
    </details>
  );
}
