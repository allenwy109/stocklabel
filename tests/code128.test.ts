import { it, expect } from "vitest";
import { patterns, encodeCode128B, validateCode128B } from "../src/lib/code128";
it("covers every symbol width", () => {
  expect(new Set(patterns).size).toBe(107);
  expect(patterns[106]).toBe("2331112");
  patterns.forEach((p, i) => {
    expect(p.length).toBe(i === 106 ? 7 : 6);
    expect([...p].reduce((a, c) => a + Number(c), 0)).toBe(i === 106 ? 13 : 11);
  });
});
it.each([
  ["ABC", 1],
  ["123456", 16],
  [" ", 1],
] as const)("known checksum %s", (s, n) =>
  expect(encodeCode128B(s).checksum).toBe(n),
);
it("encodes printable ASCII with quiet zones", () => {
  const data = Array.from({ length: 95 }, (_, i) => i);
  const r = encodeCode128B(
    data.map((i) => String.fromCharCode(i + 32)).join(""),
  );
  expect(r.codes).toEqual([
    104,
    ...data,
    data.reduce((s, v, i) => s + v * (i + 1), 104) % 103,
    106,
  ]);
  expect(r.totalModules).toBe(11 * (r.codes.length - 1) + 13 + 20);
  expect(r.quietZoneModules).toBe(10);
  expect(r.bars[0]).toEqual({ x: 10, width: 2 });
  expect(r.bars.at(-1)).toEqual({ x: r.totalModules - 12, width: 2 });
});
it.each(["", "a\t", "\x7f", "é", "商品"])("rejects %s", (s) => {
  expect(validateCode128B(s)).toBeTruthy();
  expect(() => encodeCode128B(s)).toThrow();
});
