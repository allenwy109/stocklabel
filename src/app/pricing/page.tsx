import { billingOrigin, sandboxApi } from "@/lib/billingOrigin.mjs";
import { PageTitle } from "@/components/JsonLd";
import { meta } from "@/lib/site";
const billing = billingOrigin(process.env.NEXT_PUBLIC_BILLING_ORIGIN);
const live = billing && billing !== sandboxApi;
export const metadata = meta(
  "/pricing/",
  "Pricing and Free PDF Limits",
  live
    ? "Compare monthly warehouse plans with Free Starter, which includes 100 labels per PDF batch and unlimited variance reports."
    : "Free Starter includes 100 labels per PDF batch and unlimited variance reports. See monthly plans in development.",
);
export default function Page() {
  return (
    <article>
      <PageTitle title="Pricing" path="/pricing/" />
      <p>
        {live
          ? "Free Starter is available without an account. Verify your email to choose a monthly subscription."
          : "Free Starter is available now without an account. Paid plans are planned and no payment is collected here."}
      </p>
      <div className="grid md:grid-cols-3 gap-4">
        {["Free Starter", "Single Warehouse", "Multi-Location Team"].map(
          (plan, i) => (
            <section className="card" key={plan}>
              <h3>{plan}</h3>
              <p className="font-bold text-xl">
                {["$0", "$19 / month", "$29 / month"][i]}
              </p>
              {i === 0 ? (
                <>
                  <ul>
                    <li>CSV and Excel PO import</li>
                    <li>Inline variance checks</li>
                    <li>Unlimited variance CSV exports</li>
                    <li>100 labels per PDF batch</li>
                    <li>All three label formats</li>
                  </ul>
                  <a href="/">Open workbench</a>
                </>
              ) : live ? (
                <>
                  <p>
                    {i === 1
                      ? "For larger print batches at one warehouse."
                      : "For teams receiving stock across multiple sites."}
                  </p>
                  <a className="primary" href="#billing-account">
                    Subscribe
                  </a>
                </>
              ) : (
                <>
                  <p>
                    {i === 1
                      ? "Planned for larger print batches at one warehouse."
                      : "Planned for teams coordinating receiving across multiple sites."}
                  </p>
                  <p>Online checkout opening soon</p>
                  <a
                    href={
                      "mailto:stocklabel@aiotfy.com?subject=" +
                      encodeURIComponent(plan + " early access")
                    }
                  >
                    Request early access
                  </a>
                </>
              )}
            </section>
          ),
        )}
      </div>
    </article>
  );
}
