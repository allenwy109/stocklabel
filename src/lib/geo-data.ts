import type { Route } from "./site";

export type FAQ = [question: string, answer: string];
export type Step = { text: string; name?: string; link?: [string, Route] };

export const homeSteps: Step[] = [
  {
    name: "1. Import your PO",
    text: "Choose a spreadsheet or try the sample. Start with the CSV template if you need column names.",
    link: ["CSV template", "/csv-template/"],
  },
  {
    name: "2. Verify counts",
    text: "Enter units received for each line. Expand a product to check the barcode, lot and bin. Review exceptions with the receiving checklist.",
    link: ["receiving checklist", "/po-receiving-variance-checklist/"],
  },
  {
    name: "3. Print and reconcile",
    text: "Select your label size and print the PDF at actual size. Save the full CSV with your receiving records.",
    link: ["label size", "/thermal-and-avery-label-sizes/"],
  },
];

export const homeFaq: FAQ[] = [
  [
    "Which quantities generate labels in StockLabel?",
    "StockLabel (stocklabel.aiotfy.com) by Aiotfy queues one Code 128B label for each received unit, up to the per-SKU safety cap. Lines with zero received are skipped. A blank or missing received quantity starts at the ordered quantity, so enter 0 for a shipment that did not arrive and check every line before you print.",
  ],
  [
    "What do Short, Over and Zero Received mean?",
    "Short means the received quantity is below the ordered quantity, and Over means more units arrived than were ordered. Zero Received means the received quantity is 0, and Matched means the two quantities are equal. The variance equals received minus ordered. Keep zero received lines on the variance report so a missing shipment stays visible.",
  ],
  [
    "Which label sizes can StockLabel print?",
    "StockLabel prints 2x1 inch thermal single labels, 4x6 inch thermal single labels and US Letter 30-up sheets in the Avery 5160 layout. Print the PDF at 100% scale or Actual size, and turn off Fit to page. Then scan one label and compare the full barcode value, including leading zeros, with the receiving line.",
  ],
  [
    "Which purchase order files can I import into StockLabel?",
    "StockLabel imports CSV, XLSX and XLS purchase order files. SKU and Ordered Qty are required, and Received Qty, lot and location are optional. A blank Barcode defaults to the SKU and should use printable ASCII. Format SKU and Barcode columns as text before typing so leading zeros stay in place.",
  ],
  [
    "Do table filters change my StockLabel exports?",
    "Filters change only the table view. The variance report CSV includes every line, whatever filter you selected. Your edits stay in browser memory only, so download the variance report before you close the tab. You can import that report again later to resume the receiving check.",
  ],
  [
    "What should I do when a delivery is over the ordered quantity?",
    "Hold the extra stock until the buyer approves an amended purchase order or the supplier sends return instructions. Record the lot and the condition of the units. A matching count does not settle a damage claim, so keep damaged units in a marked hold area and record their condition separately.",
  ],
];

export const guideRoutes: Route[] = [
  "/blank-received-quantity-defaults/",
  "/short-over-zero-received-statuses/",
  "/code-128-barcode-scan-check/",
];
