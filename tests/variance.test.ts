import { it, expect } from "vitest";
import {
  computeBatchSummary,
  computeLineVariance,
  expandLabelsForPrint,
} from "../src/lib/variance";
import { SAMPLE_PO_ITEMS } from "../src/lib/po-parser";
const line = (receivedQty: number) => ({
  ...SAMPLE_PO_ITEMS[0],
  orderedQty: 10,
  receivedQty,
});
it.each([
  [10, "Matched"],
  [3, "Short"],
  [12, "Over"],
  [0, "Zero Received"],
] as const)("uses actual count %i", (n, status) => {
  expect(computeLineVariance(line(n))).toMatchObject({
    status,
    variance: n - 10,
    rawLabelsNeeded: n,
    labelsQueued: n,
  });
  expect(expandLabelsForPrint([line(n)]).labels).toHaveLength(n);
});
it("clamps both inputs", () =>
  expect(computeLineVariance({ ...line(-10), orderedQty: 4.5 })).toMatchObject({
    receivedQty: 0,
    orderedQty: 4,
  }));
it("caps SKU across lots before limiting a PDF", () => {
  const items = [line(99999), line(2)];
  expect(computeLineVariance(items[0])).toMatchObject({
    labelsQueued: 500,
    capped: true,
  });
  expect(computeBatchSummary(items)).toMatchObject({
    totalReceived: 100001,
    labelsQueued: 500,
    cappedSkus: [items[0].sku],
    exceedsFreeLimit: true,
  });
  expect(expandLabelsForPrint(items, { maxTotalLabels: 100 })).toMatchObject({
    totalRequested: 500,
    exportedCount: 100,
    truncatedByBatchLimit: true,
  });
  expect(
    expandLabelsForPrint(items, { perSkuCap: 100, maxTotalLabels: 100 })
      .truncatedByBatchLimit,
  ).toBe(false);
});
it("summarizes all rows", () =>
  expect(computeBatchSummary(SAMPLE_PO_ITEMS)).toMatchObject({
    counts: { Matched: 4, Short: 2, Over: 1, "Zero Received": 1 },
    totalOrdered: 96,
    totalReceived: 74,
    netVariance: -22,
    exceedsFreeLimit: false,
  }));

it.each([100,1000,5000])("applies batch boundary %i after SKU limits",limit=>{
  for(const n of [limit-1,limit,limit+1]){
    const result=expandLabelsForPrint([line(n)],{perSkuCap:6000,maxTotalLabels:limit});
    expect(result.exportedCount).toBe(Math.min(n,limit));
    expect(result.truncatedByBatchLimit).toBe(n>limit);
  }
});
