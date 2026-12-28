export const base = "https://stocklabel.aiotfy.com";
export const routes = {
  "/": "Workbench",
  "/csv-template/": "CSV template",
  "/po-receiving-variance-checklist/": "Receiving checklist",
  "/thermal-and-avery-label-sizes/": "Label sizes",
  "/pricing/": "Pricing",
  "/blank-received-quantity-defaults/": "Blank received quantities",
  "/short-over-zero-received-statuses/": "Receiving statuses",
  "/code-128-barcode-scan-check/": "Code 128B scan checks",
  "/receiving-variance-report-resume-session/": "Resume receiving session",
  "/per-sku-label-safety-cap/": "Per-SKU label safety cap",
  "/privacy/": "Privacy",
};
export type Route = keyof typeof routes;
export const primaryRoutes: Route[] = [
  "/",
  "/csv-template/",
  "/po-receiving-variance-checklist/",
  "/thermal-and-avery-label-sizes/",
  "/pricing/",
];
export function meta(
  path: keyof typeof routes,
  title: string,
  description: string,
) {
  const url = base + path,
    image = base + "/og-stocklabel.png";
  return {
    title: title + " | StockLabel",
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      images: [{ url: image, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image" as const,
      title,
      description,
      images: [image],
    },
  };
}
