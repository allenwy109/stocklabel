import { it, expect } from "vitest";
import * as XLSX from "xlsx";
import {
  parsePoCsv,
  parsePoFile,
  SAMPLE_PO_ITEMS,
  SAMPLE_PO_CSV,
} from "../src/lib/po-parser";
it("round trips sample", () =>
  expect(parsePoCsv(SAMPLE_PO_CSV)).toEqual(SAMPLE_PO_ITEMS));
it("reads BOM, commas, quotes, aliases and missing counts", async () => {
  const csv =
    '\ufeffITEM Code,description,po_qty,warehouse_bin\r\n001,"Cable, ""XL""\nblack",6,B2\r\n';
  const bytes = new TextEncoder().encode(csv);
  for (const input of [csv, bytes, bytes.buffer])
    expect(await parsePoFile(input)).toEqual([
      {
        sku: "001",
        barcode: "001",
        productName: 'Cable, "XL"\nblack',
        orderedQty: 6,
        receivedQty: 6,
        lot: "",
        location: "B2",
      },
    ]);
});
it.each(["xlsx", "xls"] as const)("reads real %s", async (bookType) => {
  const book = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([
    [
      "product_sku",
      "Title",
      "GTIN",
      "Quantity",
      "actual qty",
      "batch",
      "shelf",
    ],
    ["a", "Red", 123, 4, 0, "L", "s1"],
  ]);
  sheet.C2.z = "00000";
  XLSX.utils.book_append_sheet(book, sheet);
  const data = XLSX.write(book, { type: "array", bookType });
  expect(await parsePoFile(data, "real." + bookType)).toEqual([
    {
      sku: "a",
      productName: "Red",
      barcode: "00123",
      orderedQty: 4,
      receivedQty: 0,
      lot: "L",
      location: "s1",
    },
  ]);
});
it.each([
  "a,b\n1,2",
  "SKU,qty\na,-2",
  "SKU,qty\na,2.2",
  "SKU,qty\n,1",
  'SKU,qty\n"test,1',
])("rejects invalid rows %s", (s) => expect(() => parsePoCsv(s)).toThrow());
