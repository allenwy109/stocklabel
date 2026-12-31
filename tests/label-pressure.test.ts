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
