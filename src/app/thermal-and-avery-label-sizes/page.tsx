import { meta } from "@/lib/site";
export const metadata = meta(
  "/thermal-and-avery-label-sizes/",
  "Thermal and Avery 5160 Label Sizes",
  "Calibrate thermal printers and Letter sheets with exact PDF dimensions, margins and barcode quiet zones.",
);
export default function Page() {
  return (
    <article>
      <h1>Thermal and Avery label sizes</h1>
      <p>
        Use 100% scale or Actual size. Turn off Fit to page, shrinking,
        borderless enlargement and multiple pages per sheet. A PDF point is 1/72
        inch.
      </p>
      <h2>4x6" thermal single</h2>
      <p>
        Each portrait page is 288 x 432 pt. On a compatible Zebra, Rollo or
        Brother printer, set the driver stock to 4 inches wide and 6 inches
        long. Align the guides, select gap or black mark sensing to match the
        roll and run media calibration. Feed one label to confirm it stops at
        the gap.
      </p>
      <h2>2x1" thermal single</h2>
      <p>
        Each landscape page is 144 x 72 pt. Select 2 inches across the print
        head and 1 inch in the feed direction. Start with one SKU. If a print
        spans two labels, check page length and sensor calibration before
        changing offsets.
      </p>
      <h2>US Letter 30-up (Avery 5160)</h2>
      <p>
        Choose portrait Letter, 8.5 x 11 inches (612 x 792 pt). Each page holds
        three columns and ten rows. The PDF already includes these measurements.
      </p>
      <ul>
        <li>Label size of 2.625 x 1 inch (189 x 72 pt)</li>
        <li>Top and bottom margins of 0.5 inch (36 pt)</li>
        <li>Side margins of 0.1875 inch (13.5 pt)</li>
        <li>Column gap of 0.125 inch (9 pt), with no row gap</li>
      </ul>
      <p>
        Print on plain paper first. Hold it against an unused sheet and check
        the first and last rows against a light. A constant shift suggests a
        driver offset. Increasing drift suggests scaling or the wrong paper
        size.
      </p>
      <h2>Check the scan</h2>
      <p>
        Keep at least ten narrow module widths blank on both sides of the Code
        128B symbol. Avoid folds and tape edges. If long values produce thin
        bars, try wider stock. Scan a test label and compare the full value,
        including leading zeros, with the <a href="/">receiving line</a>.
      </p>
    </article>
  );
}
