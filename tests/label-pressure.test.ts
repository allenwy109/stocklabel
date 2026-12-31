import { realCanvas } from "./label-canvas";
import { expect, it, vi } from "vitest";
import { inflateSync } from "node:zlib";
import { PDFArray, PDFDocument, PDFRawStream } from "pdf-lib";
import { generateLabelPdf } from "../src/lib/label-pdf";
import { getLabelLimit, verifiedLabelLimit } from "../src/lib/billingAccess";
import { SAMPLE_PO_ITEMS } from "../src/lib/po-parser";

const multi = {
  sku: "multi", workspace: "slot", id: "order",
  verify: async () => true, chooseWorkspace: () => {},
};
const items = Array.from({ length: 5000 }, (_, i) => ({
  ...SAMPLE_PO_ITEMS[0], sku: "SKU" + i, productName: "Café crème " + i, barcode: "BAR" + i, receivedQty: 1,
}));

it.each([
  ["thermal-2x1", 5000, 144, 72],
  ["avery-5160", 167, 612, 792],
] as const)("renders and reloads 5,000 distinct %s labels within budget", async (format, pages, width, height) => {
  const limit = await verifiedLabelLimit(multi);
  expect(limit).toBe(5000);
  const start = performance.now();
  const before = process.resourceUsage().maxRSS;
  const result = await generateLabelPdf(items, { format, maxTotalLabels: limit! });
  expect(result).toMatchObject({
    pageCount: pages, labelCount: 5000, truncatedByFreeLimit: false,
  });
  const pdf = await PDFDocument.load(result.pdfBytes);
  expect(pdf.getPageCount()).toBe(pages);
  expect(pdf.getPage(pages - 1).getSize()).toEqual({ width, height });
  // Loading the page tree alone would also pass with blank or repeated labels.
  for (const [index, item] of [[0, items[0]], [pages - 1, items[4999]]] as const) {
    const contents = pdf.getPage(index).node.Contents() as PDFArray;
    const stream = contents.lookup(0, PDFRawStream);
    const commands = inflateSync(stream.contents).toString("ascii");
    expect(commands).toContain(" re\n");
    for (const value of [item.sku, item.productName, item.barcode]) {
      const hex = Buffer.from(value, "latin1").toString("hex").toUpperCase();
      expect(commands).toContain(`<${hex}> Tj`);
    }
  }
  expect(result.pdfBytes.length).toBeLessThan(10 * 1024 ** 2);
  expect(process.resourceUsage().maxRSS - before).toBeLessThan(384 * 1024);
  expect(performance.now() - start).toBeLessThan(30000);
}, 35000);

it.each([1, Number.MAX_SAFE_INTEGER])("rejects 5,000 plus %i labels before PDF allocation", async extra => {
  const create = vi.spyOn(PDFDocument, "create");
  try {
    const batch = [...items, { ...items[0], sku: "overflow", receivedQty: extra }];
    await expect(generateLabelPdf(batch, {
      maxTotalLabels: getLabelLimit(multi), perSkuCap: Number.MAX_SAFE_INTEGER,
    })).rejects.toThrow("5,000");
    expect(create).not.toHaveBeenCalled();
  } finally {
    create.mockRestore();
  }
});

it("shares Chinese run stencils and preserves distinct 4x6 serials across 5,000 labels", async () => {
  // Exercise the browser path without a native Canvas dependency. Put ink
  // at opposite ends of two rows, including a partial final byte.
  const fillText = vi.fn();
  const context = {
    scale: vi.fn(), clearRect: vi.fn(), fillText,
    measureText: () => ({ width: 17 }),
    getImageData: (_x: number, _y: number, width: number, height: number) => {
      const data = new Uint8ClampedArray(width * height * 4);
      data[3] = 255;
      data[2 * width * 4 - 1] = 255;
      return { data };
    },
  };
  const createElement = vi.fn(() => ({ getContext: () => context }));
  vi.stubGlobal("document", { createElement });
  try {
    const labels = items.map((item, i) => ({ ...item, productName: "商品编号" + i }));
    const before = process.resourceUsage().maxRSS;
    const result = await generateLabelPdf(labels, { format: "thermal-4x6", maxTotalLabels: 5000 });
    const pdf = await PDFDocument.load(result.pdfBytes);
    expect(pdf.getPageCount()).toBe(5000);
    expect(createElement).toHaveBeenCalledTimes(1);
    expect(fillText.mock.calls.map(([glyph]) => glyph)).toEqual(["商品编号"]);
    for (const i of [0, 4999]) {
      const node = pdf.getPage(i).node;
      const commands = inflateSync((node.Contents() as PDFArray).lookup(0, PDFRawStream).contents).toString("ascii");
      expect(commands).toContain(" Do Q");
      expect(commands).toContain(`<${Buffer.from(String(i)).toString("hex")}> Tj`);
    }
    const stencils = pdf.context.enumerateIndirectObjects().filter(
      ([, obj]) => obj instanceof PDFRawStream && obj.dict.toString().includes("/ImageMask true"),
    );
    expect(stencils).toHaveLength(1);
    const mask = inflateSync((stencils[0][1] as PDFRawStream).contents);
    expect(mask[0]).toBe(0x80);
    expect(mask[19]).toBe(0x10); // 76 pixels per row, padded to 10 bytes
    expect(result.pdfBytes.length).toBeLessThan(10 * 1024 ** 2);
    expect(process.resourceUsage().maxRSS - before).toBeLessThan(384 * 1024);
  } finally {
    vi.unstubAllGlobals();
  }
}, 35000);

function stubCanvas(size: number) {
  const fillText = vi.fn();
  const context = {
    scale: vi.fn(), clearRect: vi.fn(), fillText,
    measureText: (text: string) => ({ width: Array.from(text).length * size }),
    getImageData: (_x: number, _y: number, w: number, h: number) =>
      ({ data: new Uint8ClampedArray(w * h * 4) }),
  };
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => context }) });
  return fillText;
}

it("reuses CJK runs around serials across punctuation, widths and positions", async () => {
  const names = [
    "商品编号：#", "商品，编号。#", "蓝色陶瓷咖啡杯（大号）#", "【商品编号】#",
    "商品、编号；#", "#（大号）", "品番「#」", "茶杯【#】蓝色", "咖啡杯・#",
    "Café 商品：#／红", "ＡＢＣ商品＃#！", "商品编号：#".normalize("NFKC"),
    "商品编号：＃#", "品番：﹙#﹚", "商品#号", "特价　#",
  ];
  const fillText = stubCanvas(18);
  try {
    const labels = items.map((item, i) => {
      const serial = String(1000 + i);
      // Cycle the same templates through ASCII and full-width serials.
      const digits = Math.floor(i / names.length) % 2
        ? serial.replace(/./g, digit => String.fromCharCode(digit.charCodeAt(0) + 0xfee0))
        : serial;
      return { ...item, productName: names[i % names.length].replace("#", digits) };
    });
    const before = process.resourceUsage().maxRSS;
    const result = await generateLabelPdf(labels, { format: "thermal-4x6", maxTotalLabels: 5000 });
    const pdf = await PDFDocument.load(result.pdfBytes);
    const glyphs = fillText.mock.calls.map(([glyph]) => glyph);
    expect(glyphs).toEqual(expect.arrayContaining([
      "蓝色陶瓷咖啡杯（大号）", "商品编号：", "商品，编号。", "【商品编号】",
      "商品、编号；", "（大号）", "品番「", "」", "茶杯【", "】蓝色", "咖啡杯・",
      "商品：", "／红", "商品＃", "！", "商品编号", "商品编号：＃", "品番：﹙", "﹚",
      "商品", "号", "特价　",
    ]));
    expect(glyphs.length).toBe(new Set(glyphs).size);
    for (const i of [...Array.from({ length: names.length * 2 }, (_, i) => i), 4999]) {
      const contents = pdf.getPage(i).node.Contents() as PDFArray;
      const commands = inflateSync(contents.lookup(0, PDFRawStream).contents).toString("ascii");
      const serial = Buffer.from(String(1000 + i)).toString("hex");
      expect(commands).toContain(" Do Q");
      expect(commands).toMatch(new RegExp(`<[A-F0-9]*${serial}> Tj`));
    }
    expect(result.pdfBytes.length).toBeLessThan(10 * 1024 ** 2);
    expect(process.resourceUsage().maxRSS - before).toBeLessThan(384 * 1024);
  } finally {
    vi.unstubAllGlobals();
  }
}, 35000);

it.each([
  ["thermal-2x1", 8, 5000],
  ["thermal-4x6", 18, 5000],
  ["avery-5160", 8, 167],
] as const)("shares runs across 200 rotating Chinese names on 5,000 distinct %s labels", async (format, size, pages) => {
  const colors = "红黄蓝白紫灰橙粉绿黑";
  const fabrics = "棉麻丝绒皮";
  const categories = "衣裤帽袜";
  const labels = items.map((item, i) => ({
    ...item,
    productName: "商品编号：" + colors[i % 10] + fabrics[Math.floor(i / 10) % 5]
      + categories[Math.floor(i / 50) % 4] + i,
  }));
  const fillText = stubCanvas(size);
  try {
    const before = process.resourceUsage().maxRSS;
    const result = await generateLabelPdf(labels, { format, maxTotalLabels: 5000 });
    const pdf = await PDFDocument.load(result.pdfBytes);
    expect(process.resourceUsage().maxRSS - before).toBeLessThan(384 * 1024);
    expect(result.pdfBytes.length).toBeLessThan(10 * 1024 ** 2);
    expect(result.labelCount).toBe(5000);
    expect(pdf.getPageCount()).toBe(pages);
    const expected = labels.slice(0, 200).map(item => item.productName.replace(/\d+$/, ""));
    expect(fillText.mock.calls.map(([glyph]) => glyph).sort()).toEqual(expected.sort());
    const contents = pdf.getPage(pages - 1).node.Contents() as PDFArray;
    const commands = inflateSync(contents.lookup(0, PDFRawStream).contents).toString("ascii");
    expect(commands).toContain("<34393939> Tj"); // Native serial 4999
    expect(commands).toContain("<534B5534393939> Tj"); // SKU4999
  } finally {
    vi.unstubAllGlobals();
  }
}, 35000);

it("never re-embeds a stencil after 128 intervening runs", async () => {
  const glyphs = Array.from({ length: 129 }, (_, i) => String.fromCodePoint(0x4e00 + i));
  const names = [...glyphs.slice(0, 128), glyphs[0], glyphs[128], glyphs[0], glyphs[1]];
  const fillText = stubCanvas(8);
  try {
    await generateLabelPdf(names.map((productName, i) => ({ ...items[i], productName })), {
      maxTotalLabels: names.length,
    });
    expect(fillText.mock.calls.map(([glyph]) => glyph)).toEqual(glyphs);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("embeds 1,200 distinct Han runs just once across 5,000 real 4x6 labels", async () => {
  const labels = items.map((item, i) => ({
    ...item,
    productName: String.fromCodePoint(0x4e00 + i % 1200) + "城市纪念杯：" + i,
  }));
  const before = process.resourceUsage().maxRSS;
  if (!await realCanvas()) {
    console.warn("Native canvas or Noto Sans CJK unavailable, checking stencil reuse with simulated pixels");
    stubCanvas(18);
  }
  try {
    const result = await generateLabelPdf(labels, { format: "thermal-4x6", maxTotalLabels: 5000 });
    const pdf = await PDFDocument.load(result.pdfBytes);
    expect(process.resourceUsage().maxRSS - before).toBeLessThan(384 * 1024);
    expect(result.pdfBytes.length).toBeLessThan(10 * 1024 ** 2);
    expect(result.labelCount).toBe(5000);
    expect(pdf.getPageCount()).toBe(5000);
    const stencils = pdf.context.enumerateIndirectObjects().filter(
      ([, obj]) => obj instanceof PDFRawStream && obj.dict.toString().includes("/ImageMask true"),
    );
    expect(stencils).toHaveLength(1200);
    const commands = (index: number) => inflateSync(
      (pdf.getPage(index).node.Contents() as PDFArray).lookup(0, PDFRawStream).contents,
    ).toString("ascii");
    const ref = (i: number) => commands(i).match(/\/G\d+ Do/)?.[0];
    expect(ref(0)).toBeDefined();
    expect(ref(0)).toBe(ref(4800));
    expect(ref(0)).not.toBe(ref(1));
    expect(commands(4999)).toContain("<34393939> Tj");
  } finally {
    vi.unstubAllGlobals();
  }
}, 35000);

it("fits 5,000 different serial-prefixed mixed-script names in one 4x6 PDF", async ({ skip }) => {
  const labels = items.map((item, i) => ({
    ...item,
    productName: String(i).padStart(4, "0") + "春夏ガラス한글Cafe\u0301👍🏽👩‍💻" +
      "高级布料한국カナA\u0301".repeat(5) + i,
  }));
  const before = process.resourceUsage().maxRSS;
  if (!await realCanvas()) {
    skip("Native canvas or Noto Sans CJK unavailable");
  }
  try {
    const result = await generateLabelPdf(labels, { format: "thermal-4x6", maxTotalLabels: 5000 });
    const pdf = await PDFDocument.load(result.pdfBytes);
    expect(pdf.getPageCount()).toBe(5000);
    expect(result.labelCount).toBe(5000);
    expect(result.pdfBytes.length).toBeLessThan(10 * 1024 ** 2);
    expect(process.resourceUsage().maxRSS - before).toBeLessThan(384 * 1024);
    const images = (index: number) => {
      const contents = pdf.getPage(index).node.Contents() as PDFArray;
      return inflateSync(contents.lookup(0, PDFRawStream).contents)
        .toString("ascii").match(/\/G\d+ Do/g);
    };
    expect(images(0)).toBeTruthy();
    expect(images(0)).not.toEqual(images(4999));
  } finally {
    vi.unstubAllGlobals();
  }
}, 60000);
