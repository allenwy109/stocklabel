import { Guide } from "@/components/Guide";
import { meta } from "@/lib/site";

const path = "/receiving-variance-report-resume-session/";
const title =
  "Resume a StockLabel Receiving Count After Refresh Using the Variance Report CSV";
const answer =
  "StockLabel keeps receiving edits in browser memory only, so refreshing or closing the tab clears unsaved counts. To pause and resume a purchase order check later, download the Variance Report CSV before leaving. Re-importing that CSV restores SKU, barcode, lot, location, ordered quantity, and received quantity so you can continue counting without re-entering earlier lines.";
export const metadata = meta(
  path,
  title,
  "Save in-progress PO receiving counts by exporting the Variance Report CSV and re-importing it to resume counting after a refresh.",
);

export default function Page() {
  return (
    <Guide
      path={path}
      title={title}
      answer={answer}
      heading="Common issues when resuming from a Variance Report CSV"
      columns={["Symptom", "Likely cause", "What to check or fix"]}
      rows={[
        [
          "Counts disappeared after reloading the page",
          "Edits stay in browser memory only and are cleared on refresh or tab close",
          "Download the Variance Report CSV before closing the tab, then import that file to restore your latest received counts",
        ],
        [
          "Some lines appear missing in the table before export",
          "A status filter such as Short or Over is active in the table view",
          "Switch the filter back to All to inspect every line; the Variance Report CSV always exports every row regardless of active table filters",
        ],
        [
          "Leading zeros vanished from SKUs or barcodes after editing in Excel",
          "Spreadsheet software reformatted numeric text columns when saving the CSV",
          "Re-import the original Variance Report CSV without re-saving in Excel, or format SKU and Barcode columns as text before saving",
        ],
        [
          "A leading apostrophe appears on text values opened in a plain text editor",
          "StockLabel prefixes cells starting with formula characters to protect against CSV formula injection",
          "Inspect the affected SKU or product name in the workbench and remove unexpected leading formula characters in the source sheet",
        ],
      ]}
      checklist="Save and resume a receiving session cleanly"
      steps={[
        {
          text: "Click Download Variance Report CSV before stepping away from a multi-pallet check or closing the browser tab.",
        },
        {
          text: "Store the downloaded CSV locally with the purchase order number and timestamp in the filename so the latest count is unambiguous.",
        },
        {
          text: "Open the StockLabel workbench when ready to continue and upload that saved Variance Report CSV using the standard file picker.",
        },
        {
          text: "Confirm that SKU, Barcode, Lot, Location, Ordered Qty, and Received Qty restored as expected, including any explicit 0 counts marked Zero Received.",
        },
        {
          text: "Finish entering remaining counts, export the final Variance Report CSV for purchasing, and generate the Code 128B label PDF.",
        },
      ]}
      faq={[
        [
          "Does StockLabel auto-save receiving counts if my browser refreshes?",
          "No. All purchase order files and edited counts live in browser memory only with zero server uploads. Refreshing or closing the tab clears unsaved edits, so download the Variance Report CSV whenever you want a checkpoint.",
        ],
        [
          "Which columns from the Variance Report CSV are restored on re-import?",
          "The Variance Report CSV exports SKU, Product Name, Barcode, Lot, Location, Ordered Qty, Received Qty, Variance, Status, and Labels Queued. When you import that file back into StockLabel, the parser reads the SKU, description, barcode, lot, location, ordered quantity, and received quantity columns and recalculates variance, status, and labels queued.",
        ],
        [
          "Do active table filters drop rows from the saved Variance Report CSV?",
          "No. Table filters such as Short, Over, or Zero Received change only the visible workbench table. The downloaded Variance Report CSV always includes every line from the imported purchase order.",
        ],
        [
          "Can I resume counting on a different warehouse workstation?",
          "Yes. Because the Variance Report CSV is a standard local file containing your latest ordered and received quantities, you can transfer it through your normal internal workflow and import it into StockLabel on another browser to finish the count.",
        ],
      ]}
    >
      <p>
        Use the Variance Report CSV as a clean checkpoint during split deliveries
        or shift handoffs. Lines you already set to 0 keep their explicit 0 in
        the Received Qty column, so re-importing them preserves Zero Received
        status instead of reverting to Ordered Qty.
      </p>
      <p>
        <a className="btn primary" href="/">
          Open the StockLabel workbench and load the Sample PO
        </a>
      </p>
    </Guide>
  );
}
