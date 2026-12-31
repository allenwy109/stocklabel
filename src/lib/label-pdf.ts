import { PDFDocument, PDFPage, StandardFonts, PDFName, type PDFRef } from "pdf-lib";
import { encodeCode128B, validateCode128B } from "./code128";
import { layout, today, fit, graphemes, type LabelFormatId } from "./layout";
import type { PoItem } from "./po-parser";
import { expandLabelsForPrint, MAX_PDF_LABELS } from "./variance";
export type { LabelFormatId };

type LayerCache = Map<string, { mask: Uint8Array; ref: PDFRef }>;
const MAX_LAYERS = 512;
const MAX_STENCILS = 2048;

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
  // All pages use the same fonts. Attach only the resources we draw,
  // avoiding per-page copies of fonts and empty annotation/state dictionaries.
  const fonts = doc.context.register(doc.context.obj({ Sans: sans.ref, Mono: mono.ref }));
  let images = doc.context.obj({});
  const date = today();
  let content = "";
  // Bound the lookup index separately from resources retained by PDF pages.
  const layers: LayerCache = new Map();
  const stencils = new Map<string, { refs: PDFRef[]; width: number }>();
  let ctx: CanvasRenderingContext2D | null = null;
  const sheet = format === "avery-5160";
  let previousPage: PDFPage | undefined;
  for (const [i, item] of batch.labels.entries()) {
    // Yield between groups of labels so the browser can release transient
    // canvas and text shaping resources during large batches.
    if (typeof window !== "undefined" && ctx && i % 64 === 0)
      await new Promise(resolve => setTimeout(resolve, 0));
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
      images = doc.context.obj({});
      page.node.set(PDFName.Resources, doc.context.obj({ Font: fonts, XObject: images }));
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
          const { printable, runs, vector, jamo } = textRuns(text);
          const key = (run: string) => size + ":" + run;
          const widths = new Map<string, number>();
          const runWidth = (run: string) => {
            const known = widths.get(run);
            if (known !== undefined) return known;
            const w = vector(run)
              ? font.widthOfTextAtSize(run, size)
              : stencils.get(key(run))?.width ?? Math.ceil(surface.measureText(run).width) + 2;
            widths.set(run, w);
            return w;
          };
          const measure = (parts: string[]) => parts.reduce((sum, run) => sum + runWidth(run), 0);
          const parts = runs(fit(printable, max, value => measure(runs(value)), jamo));
          let left = x + (width - measure(parts)) / 2;
          for (const run of parts) {
            const w = runWidth(run);
            if (vector(run)) {
              content += drawText(run, left);
            } else {
              let stencil = stencils.get(key(run));
              if (!stencil) {
                const refs = embedStencil(doc, surface, run, size, w, scale, layers);
                stencil = { refs, width: w };
                if (stencils.size < MAX_STENCILS) stencils.set(key(run), stencil);
              }
              for (const ref of stencil.refs) {
                const name = PDFName.of("G" + ref.objectNumber);
                images.set(name, ref);
                content += `q ${w} 0 0 ${size * 1.5} ${left.toFixed(4)} ${y - offset - size * 0.4} cm ${name} Do Q\n`;
              }
            }
            left += w;
          }
          continue;
        }
      }
      const measure = (s: string) => font.widthOfTextAtSize(s, size);
      const label = fit(/[^ -~\xa0-\xff]/.test(text)
        ? graphemes(text).map(c => /^[ -~\xa0-\xff]+$/.test(c) ? c : "?").join("")
        : text, max, measure);
      const left = x + (width - measure(label)) / 2;
      content += drawText(label, left);
    }
    // Compress each finished page immediately. Keeping pdf-lib operators
    // for thousands of distinct labels until save() exhausts browser memory.
    if (!sheet || slot === 29 || i === batch.labels.length - 1) {
      const stream = doc.context.flateStream(content + "Q\n");
      page.node.set(PDFName.Contents, doc.context.obj([doc.context.register(stream)]));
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

// Retain the original font choice for combining text. Only switch between
// PDF and canvas fonts at cluster boundaries, shaping each run as a unit.
function textRuns(text: string) {
  const simple = /^[ -~\p{Script=Latin}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Common}]+$/u.test(text)
    && !/[\p{C}\p{M}]/u.test(text);
  const printable = simple
    ? text.replace(/[\p{Nd}Ａ-Ｚａ-ｚ]+/gu, run => run.normalize("NFKC"))
    : text;
  const vector = (run: string) => simple && /^[ -~\xa0-\xff]+$/.test(run);
  // Chrome can select a different fallback font for jamo. Preserve the
  // original form even on lines mixing precomposed and decomposed syllables.
  const jamo = /[\u1100-\u11ff]/u.test(text);
  const runs = (value: string) => {
    if (!simple) return [value];
    const result: string[] = [];
    let previous: boolean | undefined;
    for (const part of graphemes(value, true)) {
      const isVector = vector(part);
      if (isVector === previous) result[result.length - 1] += part;
      else result.push(part);
      previous = isVector;
    }
    return result;
  };
  return { printable, runs, vector, jamo };
}

// A 288 dpi stencil uses the current ink color and needs no RGB or alpha stream.
function embedStencil(
  doc: PDFDocument, ctx: CanvasRenderingContext2D, text: string,
  size: number, width: number, scale: number,
  layers: LayerCache,
) {
  ctx.clearRect(0, 0, width, size * 1.5);
  ctx.fillText(text, 1, size * 1.1);
  const pixels = width * scale;
  const rows = size * 1.5 * scale;
  // Native canvases can expose their backing pixels. Read those in place
  // to avoid allocating an unmanaged ImageData copy for every distinct run.
  const canvas = ctx.canvas as HTMLCanvasElement & { data?: () => Uint8Array };
  const backing = canvas?.data?.();
  const data = backing ?? ctx.getImageData(0, 0, pixels, rows).data;
  const rowBytes = 4 * (backing ? canvas.width : pixels);
  // PDF stencil rows are byte-aligned, most significant bit first.
  const stride = Math.ceil(pixels / 8);
  const embed = (bits: Uint8Array) => doc.context.register(doc.context.flateStream(bits, {
    Type: "XObject", Subtype: "Image", Width: pixels, Height: rows,
    ImageMask: true, BitsPerComponent: 1, Decode: [1, 0],
  }));

  // Complex scripts must be shaped as a whole. For serial-prefixed runs
  // reuse the printed digits and suffix only after comparing their pixels.
  // Keep every layer on the original sampling grid, separating groups at
  // blank columns so downsampling never introduces a seam through the ink.
  // Pair nearby ink groups to share changing serials without making a PDF
  // object per digit. Limit each run to four pairs plus the remaining text.
  const digits = text.match(/^\d{3,8}/)?.[0].length ?? 0;
  const split = digits >= 3 && width >= size * 10 && layers.size < MAX_LAYERS;
  const refs: PDFRef[] = [];
  let mask = new Uint8Array(stride * rows);
  let hash = 0;
  function saveLayer() {
    if (!split) {
      refs.push(embed(mask));
      return;
    }
    const key = pixels + ":" + rows + ":" + hash;
    const known = layers.get(key);
    if (known && known.mask.every((byte, i) => byte === mask[i])) {
      refs.push(known.ref);
    } else {
      const ref = embed(mask);
      refs.push(ref);
      if (layers.size < MAX_LAYERS) layers.set(key, { mask, ref });
    }
  }
  let groups = 0;
  let gap = 3;
  for (let col = 0; col < pixels; col++) {
    let ink = false;
    let alpha = col * 4 + 3;
    for (let row = 0; row < rows; row++, alpha += rowBytes) {
      if (data[alpha] >= 128) {
        const index = row * stride + (col >> 3);
        mask[index] |= 128 >> (col & 7);
        if (split) hash = (Math.imul(hash, 31) + row * pixels + col) | 0;
        ink = true;
      }
    }
    if (split && groups < digits) {
      if (ink) gap = 0;
      else if (++gap === 3) {
        groups++;
        if (groups % 2 === 0 || groups === digits) {
          saveLayer();
          mask = new Uint8Array(stride * rows);
          hash = 0;
        }
      }
    }
  }
  if (!refs.length || mask.some(Boolean)) saveLayer();
  return refs;
}
