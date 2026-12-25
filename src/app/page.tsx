import StockLabelWorkbench from "@/components/StockLabelWorkbench";
import { meta } from "@/lib/site";
export const metadata = meta(
  "/",
  "PO Receiving Variance & Code 128 Barcode Labels",
  "Compare received quantities with purchase orders, export a variance CSV and print thermal or Avery barcode labels locally.",
);
export default function Home() {
  return (
    <>
      <StockLabelWorkbench />
      <section className="help">
        <h2>How it works</h2>
        <div className="grid md:grid-cols-3 gap-4">
          <div className="card">
            <h3>1. Import your PO</h3>
            <p>
              Choose a spreadsheet or try the sample. Start with the{" "}
              <a href="/csv-template/">CSV template</a> if you need column
              names.
            </p>
          </div>
          <div className="card">
            <h3>2. Verify counts</h3>
            <p>
              Enter units received for each line. Expand a product to check the
              barcode, lot and bin. Review exceptions with the{" "}
              <a href="/po-receiving-variance-checklist/">
                receiving checklist
              </a>
              .
            </p>
          </div>
          <div className="card">
            <h3>3. Print and reconcile</h3>
            <p>
              Select your{" "}
              <a href="/thermal-and-avery-label-sizes/">label size</a> and print
              the PDF at actual size. Save the full CSV with your receiving
              records.
            </p>
          </div>
        </div>
        <h2>Frequently asked questions</h2>
        <details>
          <summary>Which quantities generate labels?</summary>
          <p>
            Each received unit gets one label, up to the SKU cap. Zero received
            lines are skipped. Blank or missing received counts start at the
            ordered quantity, so verify every line before printing.
          </p>
        </details>
        <details>
          <summary>Do filters change my exports?</summary>
          <p>
            Filters only change the table view. Free Starter prints the first
            100 eligible labels in file order. The CSV includes every line.
          </p>
        </details>
        <details>
          <summary>What happens when I close the tab?</summary>
          <p>
            Your edits stay in memory only. Download the variance report before
            leaving. You can import it again to resume.
          </p>
        </details>
      </section>
    </>
  );
}
