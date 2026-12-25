export const base = "https://stocklabel.aiotfy.com";
export const routes = {
  "/": "Workbench",
  "/csv-template/": "CSV template",
  "/po-receiving-variance-checklist/": "Receiving checklist",
  "/thermal-and-avery-label-sizes/": "Label sizes",
  "/pricing/": "Pricing",
  "/privacy/": "Privacy",
};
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
