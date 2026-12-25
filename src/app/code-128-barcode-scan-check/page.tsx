import { Guide } from "@/components/Guide";
import { meta } from "@/lib/site";

const path = "/code-128-barcode-scan-check/";
const title =
  "Code 128B Receiving Labels: Barcode Values, Leading Zeros and Scan Checks";
const answer =
  "StockLabel prints Code 128B labels from the Barcode column, or from the SKU when Barcode is blank. Format SKU and Barcode as text before typing so leading zeros stay, and scan a test label to compare the full value with the receiving line.";
export const metadata = meta(path, title, answer);

export default function Page() {
  return (
    <Guide
      path={path}
      title={title}
      answer={answer}
      heading="Troubleshoot a missing label or failed scan"
      columns={["Scan failure cause", "What to check", "Corrective action"]}
      rows={[
        [
          "Non-ASCII characters",
          "Check Barcode or the fallback SKU for characters outside printable ASCII (32 to 126).",
          "Use an approved printable ASCII identifier in Barcode. Keep Unicode descriptions in Product Name.",
        ],
        [
          "Excel stripping leading zeros",
          "Compare the imported value with the original item record, digit by digit.",
          "Format the cells as text and re-enter the full original value before import.",
        ],
        [
          "Insufficient quiet zone",
          "Check the clear space to the left and right of the bars for tape, folds or clipping.",
          "Leave at least ten narrow module widths clear on each side.",
        ],
        [
          "Long barcode strings on 2x1 stock",
          "Check whether thin bars merge on the printed label.",
          "Try 4x6 thermal stock and scan the same value again.",
        ],
        [
          "Print scaling or Fit to page",
          "Compare the driver paper size with the selected PDF label format.",
          "Select Actual size or 100% scale and disable Fit to page.",
        ],
      ]}
      checklist="Check a Code 128B test label"
      steps={[
        { text: "Use printable ASCII in the Barcode column." },
        { text: "Format the column as text in Excel before entering values." },
        {
          text: "Keep at least ten narrow module widths blank on both sides of the symbol.",
        },
        { text: "If long values produce thin bars, try wider stock." },
        { text: "Print at 100% scale or Actual size, with Fit to page off." },
        {
          text: "Scan one label per SKU and compare with the receiving line, including leading zeros.",
        },
      ]}
      faq={[
        [
          "Which value does StockLabel encode when Barcode is empty?",
          "StockLabel uses the SKU. If the SKU contains non-ASCII characters, supply a separate printable ASCII Barcode to queue labels.",
        ],
        [
          "Will changing the cell format restore missing zeros?",
          "Formatting alone cannot recover digits already removed. Check the original identifier and enter it again in a text cell.",
        ],
        [
          "Why does a barcode scan on wider stock only?",
          "A long value packs more bars into the same width. Wider stock gives each bar and space more room at the same print resolution.",
        ],
      ]}
    >
      <p>
        Expand the product in the workbench to see the imported Barcode. Compare
        it with the source record before printing. A scanner can read 123
        correctly even when the intended identifier was 00123.
      </p>
    </Guide>
  );
}
