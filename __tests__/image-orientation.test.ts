/** @jest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import sharp from "sharp";

test.each(["images-optimus.mjs", "optimize-images.mjs"])(
  "%s applies rotated and mirrored EXIF pixels before sizing",
  async (script) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "orientation-"));
    try {
      const source = path.join(root, "public/images/source");
      fs.mkdirSync(source, { recursive: true });
      const pixels = Buffer.alloc(120 * 80 * 3);
      for (let y = 0; y < 80; y++)
        for (let x = 0; x < 120; x++) {
          const index = (y * 120 + x) * 3;
          pixels[index] = x < 60 ? 240 : 10;
          pixels[index + 1] = y < 40 ? 220 : 10;
          pixels[index + 2] = 20;
        }
      for (const orientation of [1, 2, 6, 7])
        await sharp(pixels, { raw: { width: 120, height: 80, channels: 3 } })
          .jpeg({ quality: 100 })
          .withMetadata({ orientation })
          .toFile(path.join(source, `${orientation}.jpg`));
      const result = spawnSync(
        process.execPath,
        [path.resolve("scripts", script)],
        { cwd: root, encoding: "utf8" },
      );
      expect(result.status).toBe(0);
      for (const orientation of [1, 2, 6, 7]) {
        const file = path.join(
          root,
          `public/images/optimus/${orientation}.webp`,
        );
        const meta = await sharp(file).metadata();
        expect([meta.width, meta.height]).toEqual(
          orientation >= 5 ? [80, 120] : [120, 80],
        );
        expect(meta.orientation).toBeUndefined();
        const { data, info } = await sharp(file)
          .raw()
          .toBuffer({ resolveWithObject: true });
        const sample = (x: number, y: number) =>
          [
            ...data.subarray(
              (y * info.width + x) * info.channels,
              (y * info.width + x) * info.channels + 2,
            ),
          ].map((v) => v > 120);
        const corners = [
          [10, 10],
          [info.width - 11, 10],
          [10, info.height - 11],
          [info.width - 11, info.height - 11],
        ].map(([x, y]) => sample(x, y));
        const expected: Record<number, boolean[][]> = {
          1: [
            [true, true],
            [false, true],
            [true, false],
            [false, false],
          ],
          2: [
            [false, true],
            [true, true],
            [false, false],
            [true, false],
          ],
          6: [
            [true, false],
            [true, true],
            [false, false],
            [false, true],
          ],
          7: [
            [false, false],
            [false, true],
            [true, false],
            [true, true],
          ],
        };
        expect(corners).toEqual(expected[orientation]);
      }
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  },
);
