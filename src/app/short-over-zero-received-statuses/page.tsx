import { Guide } from "@/components/Guide";
import { meta } from "@/lib/site";

const path = "/short-over-zero-received-statuses/";
const title =
  "Short, Over, Matched and Zero Received: Reading a PO Receiving Variance Report";
const answer =
  "StockLabel compares Ordered Qty with Received Qty on each line and marks it Matched, Short, Over or Zero Received. The variance is received minus ordered, so a short line shows a negative number.";
export const metadata = meta(path, title, answer);

export default function Page() {
  return (
    <Guide
      path={path}
      title={title}
      answer={answer}
      heading="How to handle each receiving status"
      columns={["Status", "Meaning", "Suggested handling"]}
      rows={[
        [
          "Matched",
          "Received equals ordered",
          "Check lot and condition before putaway",
        ],
        [
          "Short",
          "Received is below ordered",
          "Check open backorders before asking for replacement or credit",
        ],
        [
          "Over",
          "Received is above ordered",
          "Hold extra stock until the buyer approves an amended PO or return instructions",
        ],
        [
          "Zero Received",
          "Received is 0",
          "Keep the line on the report and check whether it shipped separately",
        ],
      ]}
      checklist="Review a receiving variance report"
      steps={[
        {
          text: "Match the SKU, lot and unit of measure to the purchase order and packing slip.",
        },
        {
          text: "Enter the physical count for each line, including 0 for missing items.",
        },
        {
          text: "Recount Short and Over lines and check Zero Received lines against split shipment records.",
        },
        {
          text: "Compare each confirmed difference with the written PO terms and refer unresolved discrepancies to purchasing.",
        },
        {
          text: "Export the full variance report CSV and keep it with the delivery receipt.",
        },
      ]}
      faq={[
        [
          "Can a zero net variance hide a shortage?",
          "Yes. A shortage of 3 on one SKU and an overage of 3 on another add up to 0. Review both lines separately.",
        ],
        [
          "How is Zero Received different from Short?",
          "Zero Received takes priority when the count is 0. A positive count below Ordered Qty is Short.",
        ],
        [
          "Does Matched mean the goods are ready for putaway?",
          "Matched confirms the count only. Verify lot and condition, isolate damaged units and record the damage separately.",
        ],
      ]}
    >
      <p>
        Apply tolerances only according to the written purchase order terms.
        When no written tolerance exists, escalate every discrepancy to
        purchasing for review.
      </p>
      <p>
        Filters change only the table view. The variance report CSV includes
        every line. Edits stay in browser memory only, so download the report
        before reloading or closing the tab.
      </p>
    </Guide>
  );
}
