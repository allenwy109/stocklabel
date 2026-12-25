import { PageTitle } from "@/components/JsonLd";
import { meta } from "@/lib/site";
export const metadata = meta(
  "/privacy/",
  "Privacy and Browser-Local Processing",
  "How StockLabel handles purchase orders, inventory counts, downloaded files and cookieless analytics.",
);
export default function Page() {
  return (
    <article>
      <PageTitle title="StockLabel privacy" path="/privacy/" />
      <p>
        StockLabel is part of the Aiotfy Matrix. Processing is 100%
        browser-local.
      </p>
      <h2>Purchase orders stay on your device</h2>
      <p>
        Your purchase orders, SKUs, receiving counts, variance CSVs and barcode
        PDFs never leave your device through StockLabel. They are never uploaded
        to any server. StockLabel never collects, logs or uploads your files or
        form data.
      </p>
      <p>
        Reloading or closing the tab clears the current workbench. Downloaded
        files remain wherever you save them. On shared computers, remove those
        files when you finish.
      </p>
      <h2>Cookieless analytics</h2>
      <p>
        StockLabel uses only cookieless Cloudflare edge Web Analytics for basic
        page performance and aggregate pageviews. No advertising trackers or
        external font services run in the workbench.
      </p>
      <h2>Contact</h2>
      <p>
        Email <a href="mailto:stocklabel@aiotfy.com">stocklabel@aiotfy.com</a>{" "}
        with privacy questions. Please omit purchase orders and inventory data
        from your message.
      </p>
    </article>
  );
}
