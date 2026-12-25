export interface PoItem {
  sku: string;
  productName: string;
  barcode: string;
  orderedQty: number;
  receivedQty: number;
  lot?: string;
  location?: string;
}
export const aliases = {
  sku: [
    "sku",
    "item_sku",
    "item code",
    "product_sku",
    "item number",
    "product code",
  ],
  productName: [
    "product name",
    "product_name",
    "name",
    "description",
    "item name",
    "title",
  ],
  barcode: [
    "barcode",
    "upc",
    "ean",
    "code128",
    "code128 value",
    "barcode value",
    "gtin",
  ],
  orderedQty: [
    "ordered qty",
    "ordered_qty",
    "ordered",
    "po qty",
    "qty ordered",
    "quantity",
    "qty",
    "ordered quantity",
  ],
  receivedQty: [
    "received qty",
    "received_qty",
    "received",
    "qty received",
    "actual qty",
    "received quantity",
  ],
  lot: ["lot", "batch", "lot number", "lot_code"],
  location: ["location", "bin", "aisle", "shelf", "warehouse_bin"],
};
export const SAMPLE_PO_ITEMS: PoItem[] = [
  ["CBL-USB-01", "USB-C Cable, 1 m", "850012340017", 24, 24, "A241", "A-01"],
  ["HUB-7P-02", "7-Port USB Hub", "HUB7P02", 12, 8, "B112", "A-04"],
  ["ADP-65W-03", "65W Power Adapter", "850012340031", 10, 12, "P038", "B-02"],
  ["MSE-WL-04", "Wireless Mouse", "MSE-WL-04", 16, 0, "W102", "B-03"],
  ["KBD-MK-05", "Mechanical Keyboard", "850012340055", 6, 6, "K912", "C-01"],
  ["STN-AL-06", "Aluminum Laptop Stand", "STNAL06", 8, 8, "S310", "C-02"],
  ["PAD-XL-07", "Desk Mat XL", "850012340079", 14, 10, "D112", "D-04"],
  ["CAM-HD-08", "HD Webcam", "CAMHD08", 6, 6, "C092", "D-05"],
].map(
  ([sku, productName, barcode, orderedQty, receivedQty, lot, location]) => ({
    sku: String(sku),
    productName: String(productName),
    barcode: String(barcode),
    orderedQty: +orderedQty,
    receivedQty: +receivedQty,
    lot: String(lot),
    location: String(location),
  }),
);
export const SAMPLE_PO_CSV = [
  "SKU,Product Name,Barcode,Ordered Qty,Received Qty,Lot,Location",
  ...SAMPLE_PO_ITEMS.map((i) =>
    Object.values(i)
      .map((v) =>
        typeof v === "string" ? '"' + v.replaceAll('"', '""') + '"' : v,
      )
      .join(","),
  ),
].join("\r\n");
const norm = (v: string) => v.toLowerCase().replace(/[\s_-]/g, "");
function parseRows(rows: string[][]) {
  const [header, ...body] = rows.filter((r) => r.some((v) => String(v).trim()));
  if (!header) throw Error("The file is empty.");
  const index = (key: keyof PoItem) =>
    header.findIndex((v) =>
      aliases[key].some((a) => norm(a) === norm(String(v))),
    );
  if (index("sku") < 0 || index("orderedQty") < 0)
    throw Error(
      "Include SKU and Ordered Qty columns. See the CSV template for examples.",
    );
  if (!body.length) throw Error("No product rows found.");
  return body.map((row, i) => {
    const get = (k: keyof PoItem) => String(row[index(k)] ?? "").trim();
    const sku = get("sku");
    if (!sku) throw Error("Missing SKU on line " + (i + 2));
    function qty(s: string) {
      const n = Number(
        s.replace(/^([0-9]{1,3})(,\d{3})+$/, (m) => m.replaceAll(",", "")),
      );
      if (!s || !Number.isSafeInteger(n) || n < 0)
        throw Error("Enter a non-negative whole quantity for " + sku);
      return n;
    }
    const orderedQty = qty(get("orderedQty"));
    return {
      sku,
      productName: get("productName") || sku,
      barcode: get("barcode") || sku,
      orderedQty,
      receivedQty: get("receivedQty") ? qty(get("receivedQty")) : orderedQty,
      lot: get("lot"),
      location: get("location"),
    };
  });
}
type Data = string | Uint8Array | ArrayBuffer;
export function parsePoCsv(data: Data) {
  const csv = (
    typeof data === "string" ? data : new TextDecoder().decode(data)
  ).replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (c === '"' && (!cell || quoted)) {
      if (quoted && csv[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && ",\r\n".includes(c)) {
      row.push(cell);
      cell = "";
      if (c !== ",") {
        rows.push(row);
        row = [];
        if (c === "\r" && csv[i + 1] === "\n") i++;
      }
    } else cell += c;
  }
  if (quoted) throw Error("Unclosed quote in CSV.");
  return parseRows([...rows, [...row, cell]]);
}
export async function parsePoFile(file: File | Data, name = "") {
  const data =
    typeof File !== "undefined" && file instanceof File
      ? await file.arrayBuffer()
      : (file as Data);
  const bytes = typeof data === "string" ? null : new Uint8Array(data);
  if (
    !/\.xlsx?$/i.test(
      typeof File !== "undefined" && file instanceof File ? file.name : name,
    ) &&
    !(bytes && (bytes[0] === 208 || (bytes[0] === 80 && bytes[1] === 75)))
  )
    return parsePoCsv(data);
  const XLSX = await import("xlsx");
  const book = XLSX.read(data, {
    type: "array",
    sheets: 0,
    cellFormula: false,
  });
  return parseRows(
    XLSX.utils.sheet_to_json<string[]>(book.Sheets[book.SheetNames[0]], {
      header: 1,
      raw: false,
      defval: "",
    }),
  );
}
