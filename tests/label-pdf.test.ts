import { it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { generateLabelPdf } from "../src/lib/label-pdf";
import { SAMPLE_PO_ITEMS } from "../src/lib/po-parser";
const product = {
  ...SAMPLE_PO_ITEMS[0],
  productName: "商品".repeat(100),
  lot: "箱",
};
it.each([
  ["thermal-4x6", 288, 432, 3, 3],
  ["thermal-2x1", 144, 72, 3, 3],
  ["avery-5160", 612, 792, 31, 2],
  ["avery-5160", 612, 792, 30, 1],
] as const)(
  "reloads %s %i x %i for %i units",
  async (format, width, height, receivedQty, pages) => {
    const result = await generateLabelPdf([{ ...product, receivedQty }], {
      format,
    });
    expect(result).toMatchObject({
      pageCount: pages,
      labelCount: receivedQty,
      format,
      truncatedByFreeLimit: false,
    });
    const doc = await PDFDocument.load(result.pdfBytes);
    expect(doc.getPageCount()).toBe(pages);
    for (const page of doc.getPages())
      expect(page.getSize()).toEqual({ width, height });
  },
);
it("skips invalid values before truncating", async () => {
  const result = await generateLabelPdf(
    [{ ...product, barcode: "中文" }, product],
    { maxTotalLabels: 2 },
  );
  expect(result).toMatchObject({
    labelCount: 2,
    skippedInvalidBarcodes: ["中文"],
    truncatedByFreeLimit: true,
  });
});
