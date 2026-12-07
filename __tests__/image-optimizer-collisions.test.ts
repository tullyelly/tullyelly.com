/** @jest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import sharp from "sharp";
import { assertUniqueOutputs } from "../scripts/image-optimizer-utils.mjs";

const scripts = [
  "images-optimus.mjs",
  "optimize-images.mjs",
  "optimize-animated-webp.mjs",
];

describe("optimizer destination collisions", () => {
  it.each(scripts)(
    "rejects %s without changing sources, output or manifest",
    (script) => {
      const root = fs.mkdtempSync(
        path.join(os.tmpdir(), "optimizer-collision-"),
      );
      try {
        const source = path.join(root, "public/images/source");
        const output = path.join(root, "public/images/optimus");
        fs.mkdirSync(source, { recursive: true });
        fs.mkdirSync(output, { recursive: true });
        fs.mkdirSync(path.join(root, "lib/images"), { recursive: true });
        const extensions =
          script === "optimize-images.mjs" ? ["jpg", "png"] : ["gif", "mp4"];
        if (script === "images-optimus.mjs") extensions[0] = "jpg";
        const inputs = [
          ...extensions.map((ext) => `giannis.${ext}`),
          "unrelated.jpg",
        ];
        for (const file of inputs)
          fs.writeFileSync(path.join(source, file), file);
        fs.writeFileSync(path.join(output, "giannis.webp"), "existing output");
        const manifest = path.join(
          root,
          "lib/images/optimus-images-manifest.json",
        );
        fs.writeFileSync(manifest, "existing manifest");
        const result = spawnSync(
          process.execPath,
          [path.resolve("scripts", script)],
          { cwd: root, encoding: "utf8" },
        );
        expect(result.status).toBe(1);
        for (const file of inputs)
          expect(fs.readFileSync(path.join(source, file), "utf8")).toBe(file);
        expect(fs.readdirSync(output)).toEqual(["giannis.webp"]);
        expect(fs.readFileSync(path.join(output, "giannis.webp"), "utf8")).toBe(
          "existing output",
        );
        expect(fs.readFileSync(manifest, "utf8")).toBe("existing manifest");
        for (const ext of extensions)
          expect(result.stderr).toContain(`giannis.${ext}`);
        expect(result.stderr).toContain("giannis.webp");
        expect(result.stderr).toContain("Rename one input and rerun");
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    },
  );

  it("keeps nested destinations distinct", () => {
    expect(() =>
      assertUniqueOutputs(
        ["/source/home/giannis.jpg", "/source/away/giannis.mp4"],
        "/source",
        "/output",
      ),
    ).not.toThrow();
  });

  it("converts distinct subfolders and refreshes an existing output", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "optimizer-distinct-"));
    try {
      for (const folder of ["home", "away"]) {
        const source = path.join(root, "public/images/source", folder);
        fs.mkdirSync(source, { recursive: true });
        await sharp({
          create: { width: 4, height: 3, channels: 3, background: "red" },
        })
          .png()
          .toFile(path.join(source, "giannis.png"));
      }
      fs.mkdirSync(path.join(root, "public/images/optimus/home"), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(root, "public/images/optimus/home/giannis.webp"),
        "old",
      );
      const result = spawnSync(
        process.execPath,
        [path.resolve("scripts/optimize-images.mjs")],
        { cwd: root, encoding: "utf8" },
      );
      expect(result.status).toBe(0);
      for (const folder of ["home", "away"])
        expect(
          (
            await sharp(
              path.join(root, "public/images/optimus", folder, "giannis.webp"),
            ).metadata()
          ).width,
        ).toBe(4);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
