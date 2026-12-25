import { validateCode128B } from "./code128";
import { batchLines } from "./variance";
import type { PoItem } from "./po-parser";
export const cleanText = (s: string) => s.replace(/[\u2013\u2014]/g, "-");
export function csvText(value: string) {
  let s = cleanText(value);
  if (/^[\t\r\n]|^\s*[=+@-]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
}
export function exportVarianceCsv(items: PoItem[], cap = 500) {
  return [
    "SKU,Product Name,Barcode,Lot,Location,Ordered Qty,Received Qty,Variance,Status,Labels Queued",
    ...batchLines(items, cap, (i) => !validateCode128B(i.barcode)).map((i) =>
      [
        ...[i.sku, i.productName, i.barcode, i.lot || "", i.location || ""].map(
          csvText,
        ),
        i.orderedQty,
        i.receivedQty,
        i.variance,
        i.status,
        i.labelsQueued,
      ].join(","),
    ),
  ].join("\r\n");
}
export function download(name: string, data: string | Uint8Array) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([typeof data === "string" ? data : new Uint8Array(data)], {
      type: name.endsWith(".pdf")
        ? "application/pdf"
        : "text/csv;charset=utf-8",
    }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
