import { PageTitle, HowTo, Questions } from "@/components/JsonLd";
import { GuideLinks } from "@/components/Guide";
import { meta } from "@/lib/site";
import { SampleButton, ScrollTable } from "@/components/ScrollTable";
import { aliases, SAMPLE_PO_ITEMS } from "@/lib/po-parser";
export const metadata = meta(
  "/csv-template/",
  "Purchase Order CSV Template",
  "Download an eight-line sample PO and check supported CSV and Excel column headers.",
);
export default function Page() {
  const names = [
    "SKU",
    "Product Name",
    "Barcode",
    "Ordered Qty",
    "Received Qty",
    "Lot",
    "Location",
  ];
  const rules = [
    "Required. Use one identifier per product.",
    "Defaults to SKU.",
    "Defaults to SKU. Use printable ASCII.",
    "Required. Whole units, zero or more.",
    "Whole units. A blank defaults to Ordered Qty. Enter 0 for a missing shipment.",
    "Optional production batch.",
    "Optional putaway bin.",
  ];
  return (
    <article>
      <PageTitle title="Purchase order CSV template" path="/csv-template/" />
      <p>
        Download stocklabel-po-template.csv to try all four receiving statuses.
        Replace the eight sample lines with your own products and open it in the{" "}
        <a href="/">workbench</a>.
      </p>
      <SampleButton />
      <h2>Column requirements</h2>
      <p>
        Put headers in the first row of the first worksheet. CSV files use UTF-8
        and commas. XLSX and XLS files can use the same columns in any order.
        Capitalization, spaces, underscores and hyphens are interchangeable.
      </p>
      <ScrollTable>
        <table className="bg-white">
          <thead>
            <tr>
              <th>Column</th>
              <th>Accepted headers</th>
              <th>Rule</th>
            </tr>
          </thead>
          <tbody>
            {Object.values(aliases).map((list, i) => (
              <tr key={i}>
                <td>{names[i]}</td>
                <td>{list.join(", ")}</td>
                <td>{rules[i]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollTable>
      <h2>Example rows</h2>
      <ScrollTable>
        <table className="bg-white">
          <thead>
            <tr>
              {names.map((n) => (
                <th key={n}>{n}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SAMPLE_PO_ITEMS.slice(0, 4).map((l) => (
              <tr key={l.sku}>
                {Object.values(l).map((v, i) => (
                  <td key={i}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollTable>
      <HowTo
        name="Prepare a purchase order file"
        steps={[
          {
            text: "Download the sample CSV and replace the example rows with your PO lines.",
          },
          {
            text: "Format SKU and Barcode as text before typing to preserve leading zeros.",
          },
          {
            text: "Wrap CSV names containing commas in double quotes. Split lots across rows with the same SKU to share one safety cap.",
          },
          {
            text: "Import the file and verify Received Qty on every line before printing.",
          },
        ]}
      />
      <Questions
        faq={[
          [
            "Which columns are required?",
            "Include SKU and Ordered Qty. Use whole units of zero or more for quantities.",
          ],
          [
            "Can I import an Excel workbook?",
            "Yes. Put the headers in the first row of the first worksheet in an XLSX or XLS file.",
          ],
        ]}
      />
      <GuideLinks current="/csv-template/" />
    </article>
  );
}
