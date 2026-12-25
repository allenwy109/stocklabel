import { Guide } from "@/components/Guide";
import { meta } from "@/lib/site";

const path = "/blank-received-quantity-defaults/";
const title =
  "Blank Received Quantity in a PO Import: Why It Defaults to the Ordered Quantity";
const answer =
  "In StockLabel, a blank or missing received quantity starts at the ordered quantity. If a shipment did not arrive, enter 0 in Received Qty so the line shows Zero Received and no labels are queued for it.";
export const metadata = meta(path, title, answer);

export default function Page() {
  return (
    <Guide
      path={path}
      title={title}
      answer={answer}
      heading="How StockLabel reads Received Qty"
      columns={[
        "Received Qty cell",
        "StockLabel reads",
        "Status depends on ordered qty",
        "Labels",
      ]}
      rows={[
        [
          "Blank",
          "Ordered quantity",
          "Matched",
          "One per ordered unit, up to the SKU cap",
        ],
        ["0", "Zero", "Zero Received", "Skipped"],
        [
          "Less than ordered",
          "Entered number",
          "Short",
          "One per received unit",
        ],
        [
          "More than ordered",
          "Entered number",
          "Over",
          "One per received unit",
        ],
      ]}
      checklist="Check imported quantities before printing"
      steps={[
        {
          text: "Review Received Qty on every line right after importing a PO file.",
        },
        {
          text: "Use Reset Received to 0 when counting a delivery from zero instead of editing from ordered quantities.",
        },
        {
          text: "Enter 0 for any SKU that did not arrive so it records Zero Received and queues no labels.",
        },
        {
          text: "Verify Labels Queued matches the physical unit count before downloading the Code 128B PDF.",
        },
      ]}
      faq={[
        [
          "Why did labels print for items I did not receive?",
          "A blank received count can leave the ordered quantity in the queue. Check the imported line, enter the physical count and download a new PDF before using the labels.",
        ],
        [
          "What happens when Received Qty is blank?",
          "StockLabel copies Ordered Qty into Received Qty on import. The same default applies if the file omits the entire Received Qty column.",
        ],
        [
          "How do I record a missing shipment?",
          "Enter 0 on each missing line. Export the variance report to retain the Zero Received entries for purchasing. Those lines queue no labels.",
        ],
      ]}
    >
      <p>
        These examples assume a positive order quantity and a valid barcode.
        Zero Received takes precedence whenever the count is 0, even if Ordered
        Qty is also 0. The safety cap applies across all lots of the same SKU.
      </p>
      <p>
        For example, if the PO lists 12 units and only 8 arrive, leaving the
        cell blank queues 12 labels at the default cap. Enter 8 to record a
        variance of -4 and queue 8 labels.
      </p>
    </Guide>
  );
}
