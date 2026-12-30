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
        workbench form data.
      </p>
      <p>
        Reloading or closing the tab clears the current workbench. Downloaded
        files remain wherever you save them. On shared computers, remove those
        files when you finish.
      </p>
      <h2>Cookieless analytics</h2>
      <p>
        StockLabel uses cookieless Cloudflare edge Web Analytics for basic
        page performance and aggregate pageviews. No advertising trackers or
        external font services run in the workbench.
      </p>
      <h2>Contact</h2>
      <p>
        Email <a href="mailto:stocklabel@aiotfy.com">stocklabel@aiotfy.com</a>{" "}
        with privacy questions. Please omit purchase orders and inventory data
        from your message.
      </p>
      <section>
        <h2>Optional HQ analytics</h2>
        <p>Your browser saves your choice in localStorage. If you opt in, Aiotfy HQ receives usage events at events.aiotfy.com/v1/events with a random visitor ID valid for up to 30 days in localStorage, a session ID, channel and campaign code. Optional feedback sends only the product, a submission ID, topic, rating and reason to events.aiotfy.com/v1/feedback. Neither request includes filenames or file contents. To withdraw, select HQ analytics · change and then No thanks. Do Not Track and Global Privacy Control block both requests.</p>
      </section>
    </article>
  );
}
