/** @jest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import sharp from "sharp";

test.each(["images-optimus.mjs", "optimize-images.mjs"])(
  "%s preserves WebP frames, delays, loop and failed sources",
  async (script) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "animated-webp-"));
    try {
      const source = path.join(root, "public/images/source");
      fs.mkdirSync(source, { recursive: true });
      const frames = Buffer.concat([
        Buffer.alloc(12 * 8 * 3, 0),
        Buffer.alloc(12 * 8 * 3, 255),
      ]);
      const animation = await sharp(frames, {
        raw: { width: 12, height: 16, channels: 3, pageHeight: 8 },
      })
        .webp({ lossless: true, delay: [120, 240], loop: 3 })
        .toBuffer();
      fs.writeFileSync(path.join(source, "loop.webp"), animation);
      await sharp({
        create: { width: 5, height: 4, channels: 3, background: "red" },
      })
        .webp()
        .toFile(path.join(source, "still.webp"));
      const run = () =>
        spawnSync(process.execPath, [path.resolve("scripts", script)], {
          cwd: root,
          encoding: "utf8",
        });
      expect(run().status).toBe(0);
      const output = path.join(root, "public/images/optimus/loop.webp");
      expect(await sharp(output, { animated: true }).metadata()).toMatchObject({
        pages: 2,
        pageHeight: 8,
        delay: [120, 240],
        loop: 3,
      });
      const { data, info } = await sharp(output, { animated: true })
        .raw()
        .toBuffer({ resolveWithObject: true });
      expect(data[0]).toBeLessThan(10);
      expect(data[info.width * 8 * info.channels]).toBeGreaterThan(245);
      expect(
        await sharp(
          path.join(root, "public/images/optimus/still.webp"),
        ).metadata(),
      ).toMatchObject({ width: 5, height: 4 });
      expect(fs.readdirSync(source)).toEqual([]);
      fs.writeFileSync(path.join(source, "loop.webp"), animation);
      fs.rmSync(output);
      fs.mkdirSync(output);
      expect(run().status).toBe(1);
      expect(fs.readFileSync(path.join(source, "loop.webp"))).toEqual(
        animation,
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  },
);
