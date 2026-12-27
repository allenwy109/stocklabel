import Walkthrough from "@/components/Walkthrough";
import { HowTo, JsonLd, Questions } from "@/components/JsonLd";
import { GuideLinks } from "@/components/Guide";
import { homeSteps, homeFaq } from "@/lib/geo-data";
import StockLabelWorkbench from "@/components/StockLabelWorkbench";
import { base, meta } from "@/lib/site";
export const metadata = meta(
  "/",
  "PO Receiving Variance & Code 128 Barcode Labels",
  "Compare received quantities with purchase orders, export a variance CSV and print thermal or Avery barcode labels locally.",
);
export default function Home() {
  return (
    <>
      <JsonLd
        data={{
          "@type": "SoftwareApplication",
          name: "StockLabel",
          url: base + "/",
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web Browser",
          description: metadata.description,
          publisher: { "@type": "Organization", name: "Aiotfy" },
          featureList: [
            "CSV, XLSX and XLS purchase order import",
            "Line-by-line receiving variance checks",
            "Variance CSV export",
            "Code 128B thermal and Avery 5160 label PDFs",
          ],
        }}
      />
      <StockLabelWorkbench />
      <section className="help">
        <HowTo name="How it works" steps={homeSteps} cards />
        <Walkthrough />
        <GuideLinks current="/" />
        <Questions faq={homeFaq} />
      </section>
    </>
  );
}
