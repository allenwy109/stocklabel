import { PDFDocument, PDFPage, StandardFonts, rgb, type PDFImage } from "pdf-lib";
import { encodeCode128B, validateCode128B } from "./code128";
import { layout, today, fit, type LabelFormatId } from "./layout";
import type { PoItem } from "./po-parser";
import { expandLabelsForPrint, MAX_PDF_LABELS } from "./variance";
export type { LabelFormatId };
export async function generateLabelPdf(
  items: PoItem[],
  {
    format = "thermal-2x1",
    showLotAndDate = true,
    perSkuCap = 500,
    maxTotalLabels = 100,
  }: {
    format?: LabelFormatId;
    showLotAndDate?: boolean;
    perSkuCap?: number;
    maxTotalLabels?: number;
  } = {},
) {
  const skippedInvalidBarcodes: string[] = [];
  const valid = items.filter((i) => {
    if (!validateCode128B(i.barcode)) return true;
    if (i.receivedQty > 0) skippedInvalidBarcodes.push(i.barcode);
    return false;
  });
  const batch = expandLabelsForPrint(valid, {
    perSkuCap,
    maxTotalLabels: Math.min(maxTotalLabels, MAX_PDF_LABELS),
  });
  if (maxTotalLabels >= MAX_PDF_LABELS && batch.totalRequested > MAX_PDF_LABELS)
    throw new RangeError("Split the batch into PDFs of at most 5,000 labels.");
  const doc = await PDFDocument.create();
  const sans = await doc.embedFont(StandardFonts.HelveticaBold),
    mono = await doc.embedFont(StandardFonts.Courier);
  const color = rgb(17 / 255, 24 / 255, 39 / 255),
    date = today();
  const cache = new Map<string, { image: PDFImage; w: number }>();
  const sheet = format === "avery-5160";
  let previousPage: PDFPage | undefined;
  for (const [i, item] of batch.labels.entries()) {
    // Consecutive copies of one PO line can share the finished content stream.
    if (!sheet && previousPage && item === batch.labels[i - 1]) {
      const node = previousPage.node.clone();
      doc.addPage(PDFPage.of(node, doc.context.register(node), doc));
      continue;
    }
    const { width, height, lines, pad, top, bottom } = layout(
      item,
      format,
      showLotAndDate,
      date,
    );
    const slot = sheet ? i % 30 : 0;
    const page = slot
      ? doc.getPage(Math.floor(i / 30))
      : doc.addPage(sheet ? [612, 792] : [width, height]);
    previousPage = page;
    const x = sheet ? 13.5 + (slot % 3) * 198 : 0,
      y = sheet ? 756 - Math.floor(slot / 3) * 72 : height;
    const max = width - 2 * pad;
    const { bars, totalModules } = encodeCode128B(item.barcode);
    const unit = max / totalModules;
    for (const bar of bars)
      page.drawRectangle({
        x: x + pad + bar.x * unit,
        y: y - bottom,
        width: bar.width * unit,
        height: bottom - top,
        color,
      });
    for (const { text, size, mono: isMono, y: offset } of lines) {
      const font = isMono ? mono : sans;
      if (/[^ -~\xa0-\xff]/.test(text) && typeof document !== "undefined") {
        const key = JSON.stringify([size, text, isMono]);
        let raster = cache.get(key);
        if (!raster) {
          const canvas = document.createElement("canvas");
          canvas.width = max * 6;
          canvas.height = size * 9;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.scale(6, 6);
            ctx.font = "bold " + size + "px sans-serif";
            ctx.fillStyle = "#111827";
            const measure = (s: string) => ctx.measureText(s).width;
            const label = fit(text, max - 2, measure);
            ctx.fillText(label, 1, size * 1.1);
            const w = Math.min(max, Math.ceil(measure(label)) + 2);
            const clipped = document.createElement("canvas");
            clipped.width = w * 6;
            clipped.height = canvas.height;
            clipped.getContext("2d")!.drawImage(canvas, 0, 0);
            raster = { image: await doc.embedPng(clipped.toDataURL()), w };
            cache.set(key, raster);
          }
        }
        if (raster) {
          page.drawImage(raster.image, {
            x: x + (width - raster.w) / 2,
            y: y - offset - size * 0.4,
            width: raster.w,
            height: size * 1.5,
          });
          continue;
        }
      }
      const measure = (s: string) => font.widthOfTextAtSize(s, size);
      const label = fit(text.replace(/[^ -~\xa0-\xff]/g, "?"), max, measure);
      page.drawText(label, {
        font,
        size,
        color,
        x: x + (width - measure(label)) / 2,
        y: y - offset,
      });
    }
  }
  return {
    pdfBytes: await doc.save({ addDefaultPage: false }),
    pageCount: doc.getPageCount(),
    labelCount: batch.exportedCount,
    format,
    truncatedByFreeLimit: batch.truncatedByBatchLimit,
    skippedInvalidBarcodes,
  };
}
