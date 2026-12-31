import { PDFDocument, PDFPage, StandardFonts, PDFName, type PDFRef } from "pdf-lib";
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
  const date = today();
  let content = "";
  const cache = new Map<string, { ref: PDFRef; advance: number }>();
  let ctx: CanvasRenderingContext2D | null = null;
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
    if (!slot) {
      page.node.setFontDictionary(PDFName.of("Sans"), sans.ref);
      page.node.setFontDictionary(PDFName.of("Mono"), mono.ref);
      content = "q 0.066667 0.094118 0.152941 rg\n";
    }
    // Paint the bars as one path in module coordinates. Only numbers and
    // font-encoded hex strings enter the PDF drawing commands.
    content += `q ${unit.toFixed(8)} 0 0 ${bottom - top} ${x + pad} ${y - bottom} cm\n`;
    for (const bar of bars) content += `${bar.x} 0 ${bar.width} 1 re\n`;
    content += "f Q\n";
    for (const { text, size, mono: isMono, y: offset } of lines) {
      const font = isMono ? mono : sans;
      const drawText = (label: string, left: number) =>
        `BT /${isMono ? "Mono" : "Sans"} ${size} Tf ${left.toFixed(4)} ${y - offset} Td ${font.encodeText(label)} Tj ET\n`;
      if (/[^ -~\xa0-\xff]/.test(text) && typeof document !== "undefined") {
        const scale = 4;
        if (!ctx) {
          const canvas = document.createElement("canvas");
          canvas.width = max * scale;
          canvas.height = Math.max(...lines.map(line => line.size)) * 1.5 * scale;
          ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx?.scale(scale, scale);
        }
        if (ctx) {
          const surface = ctx;
          surface.font = "bold " + size + "px sans-serif";
          // Split only unshaped, left-to-right lines. Keep punctuation in
          // its original width, but fold compatibility digits (e.g. １２)
          // so a changing serial never becomes part of a CJK stencil.
          const simple = /^[ -~\p{Script=Latin}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Common}]+$/u.test(text)
            && !/[\p{C}\p{M}]/u.test(text);
          const printable = simple
            ? text.replace(/[\p{Nd}Ａ-Ｚａ-ｚ]+/gu, run => run.normalize("NFKC"))
            : text;
          const runs = (value: string) => simple
            ? value.match(/[ -~\xa0-\xff]+|./gu) ?? []
            : [value];
          const vector = (run: string) => simple && /^[ -~\xa0-\xff]+$/.test(run);
          const cacheKey = (run: string) => JSON.stringify([size, run]);
          const runWidth = (run: string) => vector(run)
            ? font.widthOfTextAtSize(run, size)
            : cache.get(cacheKey(run))?.advance ?? surface.measureText(run).width;
          const measure = (value: string) => runs(value).reduce((sum, run) => sum + runWidth(run), 0);
          const label = fit(printable, max, measure);
          let left = x + (width - measure(label)) / 2;
          for (const run of runs(label)) {
            const w = runWidth(run);
            if (vector(run)) {
              content += drawText(run, left);
            } else {
              const key = cacheKey(run);
              // The stencil has a point of ink clearance on either side.
              // Advance by the measured width only, even for punctuation.
              const imageWidth = Math.ceil(w) + 2;
              let glyph = cache.get(key);
              if (glyph) {
                cache.delete(key); // Reinsert as most recently used.
              } else {
                const ref = embedStencil(doc, surface, run, size, imageWidth, scale);
                glyph = { ref, advance: w };
                if (cache.size >= 128) cache.delete(cache.keys().next().value!);
              }
              cache.set(key, glyph);
              // Repeated glyphs share one resource entry per page.
              const name = PDFName.of("G" + glyph.ref.objectNumber);
              page.node.setXObject(name, glyph.ref);
              content += `q ${imageWidth} 0 0 ${size * 1.5} ${(left - 1).toFixed(4)} ${y - offset - size * 0.4} cm ${name} Do Q\n`;
            }
            left += w;
          }
          continue;
        }
      }
      const measure = (s: string) => font.widthOfTextAtSize(s, size);
      const label = fit(text.replace(/[^ -~\xa0-\xff]/g, "?"), max, measure);
      const left = x + (width - measure(label)) / 2;
      content += drawText(label, left);
    }
    // Compress each finished page immediately. Keeping pdf-lib operators
    // for thousands of distinct labels until save() exhausts browser memory.
    if (!sheet || slot === 29 || i === batch.labels.length - 1) {
      const stream = doc.context.flateStream(content + "Q\n");
      page.node.addContentStream(doc.context.register(stream));
      content = "";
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

// A 288 dpi stencil uses the current ink color and needs no RGB or alpha stream.
function embedStencil(
  doc: PDFDocument, ctx: CanvasRenderingContext2D, text: string,
  size: number, width: number, scale: number,
) {
  ctx.clearRect(0, 0, width, size * 1.5);
  ctx.fillText(text, 1, size * 1.1);
  const pixels = width * scale;
  const rows = size * 1.5 * scale;
  const { data } = ctx.getImageData(0, 0, pixels, rows);
  // PDF stencil rows are byte-aligned, most significant bit first.
  const stride = Math.ceil(pixels / 8);
  const mask = new Uint8Array(stride * rows);
  for (let row = 0, alpha = 3; row < rows; row++) {
    for (let col = 0; col < pixels; col++, alpha += 4) {
      if (data[alpha] >= 128)
        mask[row * stride + (col >> 3)] |= 128 >> (col & 7);
    }
  }
  return doc.context.register(doc.context.flateStream(mask, {
    Type: "XObject", Subtype: "Image", Width: pixels, Height: rows,
    ImageMask: true, BitsPerComponent: 1, Decode: [1, 0],
  }));
}
