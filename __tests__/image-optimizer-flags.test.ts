/** @jest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { parseFolderArg } from "../scripts/image-optimizer-utils.mjs";

test.each([
  "images-optimus.mjs",
  "optimize-images.mjs",
  "optimize-animated-webp.mjs",
])("%s rejects unsupported flags before filesystem side effects", (script) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "image-flags-"));
  try {
    const source = path.join(root, "public/images/source");
    fs.mkdirSync(source, { recursive: true });
    fs.writeFileSync(path.join(source, "original.mp4"), "source bytes");
    const result = spawnSync(
      process.execPath,
      [path.resolve("scripts", script), "--dry-run"],
      { cwd: root, encoding: "utf8" },
    );
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Unsupported option: --dry-run");
    expect(result.stderr).toContain("--help");
    expect(fs.readFileSync(path.join(source, "original.mp4"), "utf8")).toBe(
      "source bytes",
    );
    expect(fs.existsSync(path.join(root, "public/images/optimus"))).toBe(false);
    expect(fs.existsSync(path.join(root, "lib"))).toBe(false);
    expect(
      spawnSync(process.execPath, [path.resolve("scripts", script), "--help"], {
        cwd: root,
      }).status,
    ).toBe(0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
test("positional and explicit folder arguments remain usable", () => {
  expect(parseFolderArg(["photo folder"])).toBe("photo folder");
  expect(parseFolderArg(["-f", "photos"])).toBe("photos");
  expect(parseFolderArg(["--folder", "photos"])).toBe("photos");
  expect(() => parseFolderArg(["--typo"])).toThrow("--typo");
});
