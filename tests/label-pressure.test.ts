import { expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import { generateLabelPdf } from "../src/lib/label-pdf";
import { getLabelLimit, verifiedLabelLimit } from "../src/lib/billingAccess";
import { SAMPLE_PO_ITEMS } from "../src/lib/po-parser";

const multi = {
  sku: "multi", workspace: "slot", id: "order",
  verify: async () => true, chooseWorkspace: () => {},
};
const items = Array.from({ length: 100 }, (_, i) => ({
  ...SAMPLE_PO_ITEMS[0], sku: "SKU" + i, barcode: "BAR" + i, receivedQty: 50,
}));

it("renders and reloads 5,000 thermal pages within the resource budget", async () => {
  const limit = await verifiedLabelLimit(multi);
  expect(limit).toBe(5000);
  const start = performance.now();
  const before = process.resourceUsage().maxRSS;
  const result = await generateLabelPdf(items, { maxTotalLabels: limit! });
  expect(result).toMatchObject({
    pageCount: 5000, labelCount: 5000, truncatedByFreeLimit: false,
  });
  const pdf = await PDFDocument.load(result.pdfBytes);
  expect(pdf.getPageCount()).toBe(5000);
  expect(pdf.getPage(4999).getSize()).toEqual({ width: 144, height: 72 });
  expect(pdf.getPage(4999).node.Contents()).toBeDefined();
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
