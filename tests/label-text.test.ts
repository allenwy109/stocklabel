import { execFileSync, spawnSync } from "node:child_process";
import { inflateSync } from "node:zlib";
import { PDFArray, PDFDocument, PDFRawStream, PDFRef } from "pdf-lib";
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

it("loads, segments and prints without Intl.Segmenter", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(Intl, "Segmenter");
  const clusters = [
    "a\u0323\u0301", "ｶﾞ", "형".normalize("NFD"), "\u1100\u1100\u1161\u11a8",
    "👨‍👩‍👧‍👦", "♥️", "木\u{e0100}", "🏴\u{e0067}\u{e0062}\u{e007f}", "🇯🇵", "🇰🇷", "🧑🏿‍🔧", "👍🏽",
  ];
  try {
    Reflect.deleteProperty(Intl, "Segmenter");
    vi.resetModules();
    const layout = await import("../src/lib/layout");
    const { generateLabelPdf } = await import("../src/lib/label-pdf");
    expect(Intl.Segmenter).toBeUndefined();
    expect(layout.graphemes(clusters.join(""), true)).toEqual(clusters);
    expect(layout.graphemes(clusters.join(""))).toEqual(clusters.map(c => c.normalize("NFC")));
    const fillText = vi.fn();
    const ctx = {
      scale() {}, clearRect() {}, fillText,
      measureText: (s: string) => ({ width: layout.graphemes(s).length * 18 }),
      getImageData: (_x: number, _y: number, w: number, h: number) =>
        ({ data: new Uint8ClampedArray(w * h * 4) }),
    };
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => ctx }) });
    const items = parsePoCsv("SKU,Product Name,Barcode,Ordered Qty\n" +
      ["🇯🇵".repeat(17), small.normalize("NFD"), "ABC", 1].join(","));
    const { pdfBytes } = await generateLabelPdf(items, { format: "thermal-4x6" });
    expect((await PDFDocument.load(pdfBytes)).getPageCount()).toBe(1);
    expect(fillText.mock.calls.map(([run]) => run)).toEqual([
      ...small.normalize("NFD").split(" "), "🇯🇵".repeat(12),
    ]);
  } finally {
    if (descriptor) Object.defineProperty(Intl, "Segmenter", descriptor);
    vi.unstubAllGlobals();
    vi.resetModules();
  }
});

it("reconstructs each shaped mask from shared and distinct ink groups", async () => {
  const names = ["1234茶👩‍💻", "1256茶👩‍💻", "1256咖👩‍💻"];
  const expected: Buffer[] = [];
  let run = "";
  const ctx = {
    scale() {}, clearRect() {},
    fillText: (text: string) => { run = text; },
    measureText: () => ({ width: 198 }),
    getImageData: (_x: number, _y: number, w: number, h: number) => {
      const data = new Uint8ClampedArray(w * h * 4);
      const mask = Buffer.alloc(w * h / 8);
      graphemes(run).forEach((cluster, i) => {
        const pixel = (cluster.codePointAt(0)! % h) * w + 7 + i * 30;
        data[pixel * 4 + 3] = 255;
        mask[pixel >> 3] |= 128 >> (pixel & 7);
      });
      expected.push(mask);
      return { data };
    },
  };
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => ctx }) });
  try {
    const items = parsePoCsv("SKU,Product Name,Ordered Qty\n" +
      names.map((name, i) => ["SKU" + i, name, 1].join(",")).join("\n"));
    const { pdfBytes } = await generateLabelPdf(items, { format: "thermal-4x6" });
    const pdf = await PDFDocument.load(pdfBytes);
    const layers = pdf.getPages().map((page, i) => {
      const stream = (page.node.Contents() as PDFArray).lookup(0, PDFRawStream);
      const commands = inflateSync(stream.contents).toString("ascii");
      const ids = Array.from(commands.matchAll(/\/G(\d+) Do/g), m => Number(m[1]));
      const actual = Buffer.alloc(expected[i].length);
      for (const id of ids) {
        const image = pdf.context.lookup(PDFRef.of(id));
        if (!(image instanceof PDFRawStream)) throw new Error("Missing stencil");
        inflateSync(image.contents).forEach((bits, k) => { actual[k] |= bits; });
      }
      expect(actual.equals(expected[i])).toBe(true);
      return ids;
    });
    expect(layers[0]).toHaveLength(3);
    expect(layers[0][0]).toBe(layers[1][0]);
    expect(layers[0][2]).toBe(layers[1][2]);
    expect(layers[1][2]).not.toBe(layers[2][2]);
  } finally {
    vi.unstubAllGlobals();
  }
});
