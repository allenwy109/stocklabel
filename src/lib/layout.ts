import { collectGraphemes } from "unicode-segmenter/grapheme";
import type { PoItem } from "./po-parser";
import { cleanText } from "./csv-export";
export const formats = {
  "thermal-2x1": { name: '2x1" Thermal Single', width: 144, height: 72 },
  "thermal-4x6": { name: '4x6" Thermal Single', width: 288, height: 432 },
  "avery-5160": {
    name: "US Letter 30-up (Avery 5160)",
    width: 189,
    height: 72,
  },
};
export type LabelFormatId = keyof typeof formats;
export function today() {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export function layout(
  item: PoItem,
  format: LabelFormatId,
  details: boolean,
  date: string,
) {
  const large = format === "thermal-4x6";
  const { width, height } = formats[format];
  const bottom = details ? 54 : 60;
  const lines = [
    {
      text: cleanText(item.productName),
      y: large ? 70 : 11,
      size: large ? 18 : 8,
      mono: false,
    },
    {
      text: cleanText(item.sku),
      y: large ? 106 : 21,
      size: large ? 15 : 7,
      mono: true,
    },
    {
      text: item.barcode,
      y: large ? 322 : bottom + 5,
      size: large ? 14 : 6.5,
      mono: true,
    },
    ...(details
      ? [
          {
            text: cleanText(
              [date, item.lot && "Lot " + item.lot].filter(Boolean).join("   "),
            ),
            y: large ? 380 : 68,
            size: large ? 12 : 5.5,
            mono: false,
          },
        ]
      : []),
  ];
  return {
    width,
    height,
    lines,
    top: large ? 144 : 25,
    bottom: large ? 293 : bottom - 3,
    pad: large ? 14 : 5,
  };
}
let segmenter: Intl.Segmenter | undefined;

export function graphemes(text: string, preserveForm = false) {
  if (!preserveForm) text = text.normalize("NFC");
  if (typeof Intl.Segmenter !== "function") return collectGraphemes(text);
  segmenter ??= new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return Array.from(segmenter.segment(text), part => part.segment);
}

export function fit(text: string, max: number, measure: (s: string) => number, preserveForm = false) {
  if (!preserveForm) text = text.normalize("NFC");
  if (measure(text) <= max) return text;
  const chars = graphemes(text, true);
  let low = 0,
    high = chars.length;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (measure(chars.slice(0, mid).join("") + "...") <= max) low = mid;
    else high = mid;
  }
  return chars.slice(0, low).join("") + "...";
}
