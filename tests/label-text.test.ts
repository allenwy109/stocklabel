import { execFileSync, spawnSync } from "node:child_process";
import { inflateSync } from "node:zlib";
import { PDFDocument, PDFRawStream } from "pdf-lib";
import { expect, it, vi } from "vitest";
import { generateLabelPdf } from "../src/lib/label-pdf";
import { fit, graphemes } from "../src/lib/layout";
import { parsePoCsv } from "../src/lib/po-parser";
import { realCanvas } from "./label-canvas";

const small = "대한민국 국기 소형";
const large = "대한민국 국기 대형";
const latin = "Café crème";
const names = [
  small, large, small.normalize("NFD"), large.normalize("NFD"),
  "🇯🇵日本", "👍🏽茶杯", latin, latin.normalize("NFD"), "ガラス",
  "ガラス".normalize("NFD"), "ｶﾞﾗｽ", "红帽（大）／绿袜！", "Plain ASCII", "👩‍💻♥️",
];

it("fits NFC graphemes without measuring or printing partial clusters", () => {
  expect(graphemes(small.normalize("NFD"))).toEqual([...small]);
  expect(graphemes(latin.normalize("NFD"))).toEqual([...latin]);
  for (const cluster of ["🇰🇷", "👍🏽", "👩‍💻", "♥️", "ｶﾞ", "カ\u3099", "형".normalize("NFD"), "a\u0323\u0301"]) {
    const nfc = cluster.normalize("NFC");
    expect(graphemes(cluster)).toEqual([nfc]);
    const result = fit(cluster + "abcdef", 4, value => {
      expect(value === "..." || value.startsWith(nfc)).toBe(true);
      return graphemes(value).length;
    });
    expect(result).toBe(nfc + "...");
  }
});

// Draw the expected whole run independently using browser-style ImageData.
// This also checks the native backing-buffer stride and stencil bit order.
function referenceMask(run: string, size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 1040;
  canvas.height = 108;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(4, 4);
  ctx.font = "bold " + size + "px sans-serif";
  const width = (Math.ceil(ctx.measureText(run).width) + 2) * 4;
  ctx.fillText(run, 1, size * 1.1);
  const pixels = ctx.getImageData(0, 0, width, size * 6).data;
  const stride = Math.ceil(width / 8);
  const mask = Buffer.alloc(stride * size * 6);
  for (let i = 0; i < pixels.length / 4; i++) {
    const x = i % width;
    if (pixels[i * 4 + 3] >= 128)
      mask[Math.floor(i / width) * stride + Math.floor(x / 8)] |= 128 >> (x % 8);
  }
  return mask;
}

it("prints whole product and SKU runs and keeps both Korean sizes distinct", async () => {
  if (!await realCanvas()) {
    console.warn("Raster comparison unavailable without native canvas and Noto Sans CJK");
    return;
  }
  try {
    const items = parsePoCsv("SKU,Product Name,Barcode,Ordered Qty\n" +
      names.map((name, i) => [name, name, "BAR" + i, 1].join(",")).join("\n"));
    const { pdfBytes } = await generateLabelPdf(items, { format: "thermal-4x6" });
    const pdf = await PDFDocument.load(pdfBytes);
    const masks = pdf.context.enumerateIndirectObjects().flatMap(([, obj]) =>
      obj instanceof PDFRawStream && obj.dict.toString().includes("/ImageMask true")
        ? [inflateSync(obj.contents)] : []);
    const expected = [
      "대한민국", "국기", "소형", "대형",
      ...["대한민국", "국기", "소형", "대형"].map(s => s.normalize("NFD")),
      "🇯🇵日本", "👍🏽茶杯", latin, "ガラス", "ｶﾞﾗｽ", "红帽（大）／绿袜！", "👩‍💻♥️",
    ];
    expect(masks).toHaveLength(expected.length * 2);
    for (const run of expected) {
      for (const size of [18, 15]) {
        const reference = referenceMask(run, size);
        expect(masks.some(mask => mask.equals(reference)), run + " " + size).toBe(true);
      }
    }
    const { error } = spawnSync("pdftoppm", ["-v"]);
    if (error && "code" in error && error.code === "ENOENT") {
      console.warn("pdftoppm unavailable, verified PDF stencils only");
      return;
    }
    // Crop each text row independently so different barcodes cannot pass this check.
    for (const y of [74, 133]) {
      const rows = names.map((_, i) => execFileSync("pdftoppm", [
        "-singlefile", "-f", String(i + 1), "-r", "120", "-y", String(y), "-H", "55", "-",
      ], { input: pdfBytes }));
      for (const row of rows) expect(row.subarray(-480 * 55 * 3).some(v => v < 128)).toBe(true);
      expect(rows[0].equals(rows[1])).toBe(false);
      expect(rows[2].equals(rows[3])).toBe(false);
      expect(rows[8].equals(rows[9])).toBe(true);
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
