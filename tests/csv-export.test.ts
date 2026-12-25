import { it, expect } from "vitest";
import { csvText, exportVarianceCsv } from "../src/lib/csv-export";
import { SAMPLE_PO_ITEMS } from "../src/lib/po-parser";
it.each(["=", "+", "-", "@", "\t", "\r", "\n", "  =", "  +", "  -", "  @"])(
  "neutralizes %j",
  (prefix) => {
    const val = prefix + "cmd";
    const safe = /[\r\n]/.test(val) ? "\"'" + val + '"' : "'" + val;
    expect(csvText(val)).toBe(safe);
    const csv = exportVarianceCsv([
      {
        ...SAMPLE_PO_ITEMS[1],
        sku: val,
        productName: val,
        barcode: val,
        lot: val,
        location: val,
      },
    ]);
    expect(csv).toContain(
      "\r\n" +
        (safe + ",").repeat(5) +
        `12,8,-4,Short,${/[\t\r\n]/.test(val) ? 0 : 8}`,
    );
  },
);
it("escapes quotes, commas and normalizes forbidden punctuation", () => {
  expect(csvText('=SUM("x",2)')).toBe('"\'=SUM(""x"",2)"');
  expect(csvText("a\u2013b\u2014c")).toBe("a-b-c");
  expect(exportVarianceCsv([SAMPLE_PO_ITEMS[3]])).toContain(
    ",16,0,-16,Zero Received,0",
  );
});
it("keeps invalid barcode lines without consuming the cap for a later lot", () => {
  const item = SAMPLE_PO_ITEMS[1];
  const [, invalid, valid] = exportVarianceCsv(
    [{ ...item, barcode: "商品" }, item],
    5,
  ).split("\r\n");
  expect(invalid).toMatch(/,12,8,-4,Short,0$/);
  expect(valid).toMatch(/,12,8,-4,Short,5$/);
});
