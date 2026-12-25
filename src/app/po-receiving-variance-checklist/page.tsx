import { PageTitle, HowTo, Questions } from "@/components/JsonLd";
import { GuideLinks } from "@/components/Guide";
import { meta } from "@/lib/site";
export const metadata = meta(
  "/po-receiving-variance-checklist/",
  "PO Receiving Variance Checklist",
  "Count inbound stock, document shortages and overages, and reconcile supplier claims with a sample email.",
);
export default function Page() {
  return (
    <article>
      <PageTitle
        title="PO receiving variance checklist"
        path="/po-receiving-variance-checklist/"
      />
      <p>
        Keep the original PO, packing slip and delivery receipt together under
        the same shipment ID. Use one reconciliation report per delivery.
      </p>
      <HowTo
        name="At the dock"
        steps={[
          {
            text: "Match the supplier, PO number and delivery address. Record arrival time, seal number and carton count. Photograph damage before opening.",
          },
          {
            text: "Confirm the unit of measure. If the PO lists 48 units and the slip lists four cases, verify 12 units in each case before recording 48.",
          },
          {
            text: "Open the workbench and reset received quantities to zero for a fresh count. Scan the item code, separate lots and count each bin. Keep damaged units in a marked hold area and record their condition separately.",
            link: ["workbench", "/"],
          },
          {
            text: "Have a second person recount exceptions without seeing the first count. Check for split deliveries, substitutions and stock already moved to a bin.",
          },
        ]}
      />
      <h2>Apply the agreed tolerance</h2>
      <p>
        Use the PO terms. If no tolerance is documented, flag every difference
        for purchasing review. For a symmetric 2% allowance on 120 units, the
        whole unit tolerance is two. Counts of 118 to 122 fall inside it. A
        count of 117 is short by three.
      </p>
      <ul>
        <li>
          <b>Short or missing.</b> Check open backorders before requesting
          replacements or credit. Keep zero received lines on the report.
        </li>
        <li>
          <b>Over.</b> Hold extra stock until the buyer approves an amended PO
          or the supplier issues return instructions.
        </li>
        <li>
          <b>Matched.</b> Check lot and condition before putaway. A matching
          count cannot resolve a damage claim.
        </li>
      </ul>
      <h2>Supplier claim email</h2>
      <div className="card">
        <b>Subject: Count discrepancy for PO [number], delivery [reference]</b>
        <p>Hello [supplier],</p>
        <p>
          We received delivery [reference] on [date]. For SKU [code], lot [lot],
          we ordered [quantity] units and verified [quantity] units after a
          second count. The difference is [quantity] units [short or over].
        </p>
        <p>
          Attached are the variance report, packing slip and carton photos.
          Please confirm [replacement date, credit amount or collection
          instructions] by [date] and provide a claim reference.
        </p>
        Thank you,
        <br />
        [name and warehouse]
      </div>
      <h2>Close the claim</h2>
      <p>
        Log the claim ID and due date. Match the replacement receipt, credit
        memo or return tracking number to the original line. Reconcile the final
        invoice before closing the PO.
      </p>
      <Questions
        faq={[
          [
            "What should I send with a shortage claim?",
            "Include the PO number, delivery reference, SKU, lot and verified counts. Attach the variance report, packing slip and carton photos.",
          ],
          [
            "When can I close the claim?",
            "Match the credit, replacement receipt or return tracking number to the disputed line and reconcile the invoice.",
          ],
        ]}
      />
      <GuideLinks current="/po-receiving-variance-checklist/" />
    </article>
  );
}
