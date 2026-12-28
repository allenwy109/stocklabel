import { Guide } from "@/components/Guide";
import { meta } from "@/lib/site";

const path = "/per-sku-label-safety-cap/";
const title =
  "Per-SKU Label Safety Cap in StockLabel: How the 500-Label Limit Affects Print Queues";
const answer =
  "StockLabel queues one Code 128B barcode label per received unit up to a default safety cap of 500 labels per SKU across all lots in one batch. Lines above that limit keep their full received quantity and variance status in the Variance Report CSV, while queued print labels stop at the remaining cap for that SKU.";
export const metadata = meta(
  path,
  title,
  "Learn how StockLabel applies its default 500-label per-SKU safety cap across lots without changing received quantities or variance CSV counts.",
);

export default function Page() {
  return (
    <Guide
      path={path}
      title={title}
      answer={answer}
      heading="Troubleshooting per-SKU label cap behavior"
      columns={["Symptom", "Likely cause", "What to check or fix"]}
      rows={[
        [
          "Labels Queued is lower than Received Qty on a high-volume SKU",
          "The received count exceeds the default 500-label per-SKU safety cap",
          "Confirm whether individual unit labels are needed or print labels in split batches for quantities above 500 per SKU",
        ],
        [
          "A second lot of the same SKU queues fewer labels than expected",
          "The 500-label safety cap is tracked cumulatively across all valid rows sharing the same SKU",
          "Check earlier rows with the same SKU; labels already queued for the first lot reduce the remaining cap for later lots of that SKU",
        ],
        [
          "A SKU shows 0 labels queued even though Received Qty is positive",
          "The barcode value contains characters outside printable ASCII (32 to 126) and failed Code 128B validation",
          "Expand the row to inspect the Barcode value, replace non-ASCII characters, and re-check Labels Queued",
        ],
        [
          "Variance Report CSV shows full Received Qty while the label PDF has fewer pages",
          "The safety cap limits queued labels only and never alters Ordered Qty, Received Qty, Variance, or Status",
          "Use the Variance Report CSV for exact receiving reconciliation and track remaining unit labels separately when splitting large print runs",
        ],
      ]}
      checklist="Verify queued labels for high-volume SKUs before printing"
      steps={[
        {
          text: "Import your purchase order or load the Sample PO in the StockLabel workbench and enter actual received counts.",
        },
        {
          text: "Review the Labels Queued column alongside Received Qty to spot any SKU that reached the 500-label per-SKU safety cap.",
        },
        {
          text: "Check duplicate SKU rows split across multiple lots, because earlier valid lots consume the shared 500-label cap for that SKU first.",
        },
        {
          text: "Download the Variance Report CSV to confirm that full Received Qty, Variance, and Status remain exact for purchasing records.",
        },
        {
          text: "Select 2x1 inch thermal, 4x6 inch thermal, or US Letter Avery 5160, print at 100% Actual size, and scan a test label before printing large rolls.",
        },
      ]}
      faq={[
        [
          "What is the default per-SKU label safety cap in StockLabel?",
          "StockLabel caps queued Code 128B unit labels at 500 labels per SKU by default. This prevents an accidental typo in Received Qty from generating thousands of unintended PDF pages in the browser.",
        ],
        [
          "Does the per-SKU safety cap change my received quantity or variance status?",
          "No. Ordered Qty, Received Qty, Variance, and Status (Matched, Short, Over, or Zero Received) always use the exact counts you enter. Only Labels Queued is capped at the remaining per-SKU allowance.",
        ],
        [
          "How does the safety cap work when the same SKU appears on multiple lot rows?",
          "StockLabel tracks the 500-label cap cumulatively per SKU in file order. If the first lot of a SKU queues 350 labels, a second lot of the same SKU can queue up to 150 labels in that batch. Rows skipped for invalid Code 128B barcodes do not consume the cap.",
        ],
        [
          "Which label formats follow the per-SKU safety cap?",
          "All three StockLabel PDF formats follow the same queued label counts: 2x1 inch thermal single labels, 4x6 inch thermal single labels, and US Letter 30-up sheets in the Avery 5160 layout.",
        ],
      ]}
    >
      <p>
        When a row has an invalid barcode that cannot be encoded in Code 128B,
        StockLabel queues 0 labels for that row while keeping its received count
        and leaving the SKU cap available for later valid lots of the same SKU.
      </p>
      <p>
        <a className="btn primary" href="/">
          Open the StockLabel workbench and load the Sample PO
        </a>
      </p>
    </Guide>
  );
}
