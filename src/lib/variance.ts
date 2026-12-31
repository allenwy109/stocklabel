import type { PoItem } from "./po-parser";
export const MAX_PDF_LABELS = 5000;
export const statuses = ["Matched", "Short", "Over", "Zero Received"] as const;
const count = (n: number) =>
  Number.isFinite(n)
    ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.trunc(n)))
    : 0;
export function computeLineVariance(item: PoItem, perSkuCap = 500) {
  const orderedQty = count(item.orderedQty),
    receivedQty = count(item.receivedQty),
    variance = receivedQty - orderedQty;
  const status =
    statuses[!receivedQty ? 3 : !variance ? 0 : variance < 0 ? 1 : 2];
  const labelsQueued = Math.min(receivedQty, count(perSkuCap));
  return {
    ...item,
    orderedQty,
    receivedQty,
    variance,
    status,
    rawLabelsNeeded: receivedQty,
    labelsQueued,
    capped: receivedQty > labelsQueued,
  };
}
export function batchLines(
  items: PoItem[],
  cap = 500,
  eligible?: (item: PoItem) => boolean,
) {
  const used = new Map<string, number>();
  return items.map((item) => {
    const prev = used.get(item.sku) || 0;
    const line = computeLineVariance(item, cap - prev);
    // Skipped rows retain their counts and leave the cap available to later lots.
    if (eligible && !eligible(item))
      return { ...line, labelsQueued: 0, capped: false };
    used.set(item.sku, prev + line.labelsQueued);
    return line;
  });
}
export function computeBatchSummary(
  items: PoItem[],
  { perSkuCap = 500, freeBatchLimit = 100 } = {},
) {
  const lines = batchLines(items, perSkuCap);
  const counts = { Matched: 0, Short: 0, Over: 0, "Zero Received": 0 };
  let totalOrdered = 0,
    totalReceived = 0,
    labelsQueued = 0;
  const capped = new Set<string>();
  for (const line of lines) {
    counts[line.status]++;
    totalOrdered += line.orderedQty;
    totalReceived += line.receivedQty;
    labelsQueued += line.labelsQueued;
    if (line.capped) capped.add(line.sku);
  }
  return {
    lines,
    counts,
    totalOrdered,
    totalReceived,
    netVariance: totalReceived - totalOrdered,
    totalRawLabels: totalReceived,
    labelsQueued,
    cappedSkus: [...capped],
    exceedsFreeLimit: labelsQueued > freeBatchLimit,
  };
}
export function expandLabelsForPrint(
  items: PoItem[],
  { perSkuCap = 500, maxTotalLabels = Infinity } = {},
) {
  const labels: PoItem[] = [];
  let totalRequested = 0;
  for (const line of batchLines(items, perSkuCap)) {
    totalRequested += line.labelsQueued;
    for (
      let i = 0;
      i < line.labelsQueued && labels.length < maxTotalLabels;
      i++
    )
      labels.push(line);
  }
  return {
    labels,
    totalRequested,
    exportedCount: labels.length,
    truncatedByBatchLimit: totalRequested > labels.length,
  };
}
