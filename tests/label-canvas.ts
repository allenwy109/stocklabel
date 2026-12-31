import { existsSync } from "node:fs";
import { vi } from "vitest";

export async function realCanvas() {
  const font = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc";
  if (!existsSync(font)) return false;
  const native = await import("@napi-rs/canvas").catch(() => null);
  if (!native) return false;
  native.GlobalFonts.registerFromPath(font, "sans-serif");
  vi.stubGlobal("document", { createElement: () => native.createCanvas(1, 1) });
  return true;
}
