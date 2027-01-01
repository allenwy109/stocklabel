"use client";
import { sandboxApi } from "../lib/billingOrigin.mjs";
import {hqEvent} from "../app/HqControls";
import { Fragment, useState, useEffect, useRef } from "react";
import {useAccess} from "../app/BillingAccount";
import {
  UploadCloud,
  FileSpreadsheet,
  Trash2,
  Layers,
  CheckCircle2,
  ArrowDownCircle,
  ArrowUpCircle,
  CircleSlash,
  Barcode,
  Printer,
  Download,
  FileDown,
  Minus,
  Plus,
  ChevronDown,
  ClipboardList,
  RotateCcw,
  CheckCheck,
  AlertTriangle,
} from "lucide-react";
import { parsePoFile, SAMPLE_PO_ITEMS, type PoItem } from "@/lib/po-parser";
import { statuses, computeBatchSummary, MAX_PDF_LABELS } from "@/lib/variance";
import { validateCode128B, encodeCode128B } from "@/lib/code128";
import { formats, layout, fit, graphemes, today, type LabelFormatId } from "@/lib/layout";
import { download, exportVarianceCsv, cleanText } from "@/lib/csv-export";
import { ScrollTable } from "./ScrollTable";

function Preview({
  item,
  format,
  details,
}: {
  item?: PoItem;
  format: LabelFormatId;
  details: boolean;
}) {
  const [date, set] = useState("");
  const [context, setContext] = useState<CanvasRenderingContext2D | null>(null);
  useEffect(() => {
    set(today());
    setContext(document.createElement("canvas").getContext("2d"));
  }, []);
  if (!item) return <div className="stage">No printable labels queued</div>;
  const { width, height, pad, top, bottom, lines } = layout(
    item,
    format,
    details,
    date,
  );
  const { bars, totalModules } = encodeCode128B(item.barcode);
  const unit = (width - pad * 2) / totalModules;
  return (
    <div className="stage">
      <svg
        role="img"
        aria-label={"Label for " + cleanText(item.sku)}
        viewBox={`0 0 ${width} ${height}`}
        fill="#111827"
      >
        {lines.map((l, i) => {
          const family = l.mono ? "monospace" : "Arial, sans-serif";
          const weight = l.mono ? 400 : 700;
          if (context) context.font = `${weight} ${l.size}px ${family}`;
          const measure = (value: string) =>
            context?.measureText(value).width ??
            graphemes(value).reduce((sum, cluster) => {
              const em = /^[ -~]$/.test(cluster)
                ? l.mono ? 0.61 : /[MW]/.test(cluster) ? 0.96 : 0.63
                : /\p{Emoji_Presentation}|\uFE0F/u.test(cluster) ? 1.5 : 1;
              return sum + em * l.size;
            }, 0);
          return (
            <text
              key={i}
              x={width / 2}
              y={l.y}
              textAnchor="middle"
              fontSize={l.size}
              fontFamily={family}
              fontWeight={weight}
            >
              {fit(l.text, width - pad * 2, measure)}
            </text>
          );
        })}
        {bars.map((b) => (
          <rect
            key={b.x}
            x={pad + b.x * unit}
            y={top}
            width={b.width * unit}
            height={bottom - top}
          />
        ))}
      </svg>
    </div>
  );
}
const labels = (n: number) => n + (n === 1 ? " label" : " labels");
const tones = ["neutral", "matched", "short", "over", "zero", "queued"];
const Icons = [
  Layers,
  CheckCircle2,
  ArrowDownCircle,
  ArrowUpCircle,
  CircleSlash,
  Barcode,
];
export default function StockLabelWorkbench() {
  const { access, labelLimit, selectBatch } = useAccess(SAMPLE_PO_ITEMS);
  const [items, setItems] = useState<PoItem[]>(SAMPLE_PO_ITEMS);
  const [source, setSource] = useState("Sample PO");
  const [editing, setEditing] = useState<number | null>(null);
  const [filter, setFilter] = useState("All");
  const [cap, setCap] = useState("500");
  const [format, setFormat] = useState<LabelFormatId>("thermal-2x1");
  const [details, setDetails] = useState(true);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const summary = computeBatchSummary(items, { perSkuCap: +cap });
  const { lines, counts } = summary;
  const invalid = lines.filter(
    (l) => l.receivedQty && validateCode128B(l.barcode),
  );
  const valid = computeBatchSummary(
    items.filter((i) => !validateCode128B(i.barcode)),
    { perSkuCap: +cap },
  );
  const { labelsQueued: queued, cappedSkus } = valid;
  const oversized = labelLimit === MAX_PDF_LABELS && queued > labelLimit;
  const shown = lines
    .map((l, i) => ({ ...l, i }))
    .filter((l) => filter === "All" || filter === l.status || editing === l.i);
  function replace(next: PoItem[], name: string) {
    if (process.env.NEXT_PUBLIC_BILLING_ORIGIN && !selectBatch(next)) return;
    setItems(next);
    setSource(name);
    setFilter("All");
    setError("");
    setOpen(null);
  }
  async function load(file?: File) {
    if (!file || busy) return;
    setBusy(true);
    try {
      if (!/\.(csv|xlsx?)$/i.test(file.name))
        throw Error("Choose a CSV, XLSX or XLS file.");
      replace(await parsePoFile(file), file.name); hqEvent('import'); hqEvent('result');
    } catch (e) {
      setError(
        cleanText(e instanceof Error ? e.message : "Unable to read this file."),
      );
    } finally {
      setBusy(false);
    }
  }
  async function pdf() {
    setBusy(true);
    setError("");
    try {
      const { generateLabelPdf } = await import("@/lib/label-pdf");
      const result = await generateLabelPdf(items, {
        format,
        perSkuCap: +cap,
        showLotAndDate: details,maxTotalLabels:labelLimit,
      });
      download("stocklabel-labels-" + format + ".pdf", result.pdfBytes); hqEvent('export');
    } catch {
      setError(
        "Could not create the PDF. Check your barcode values and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  function edit(i: number, n: number) {
    setItems((old) =>
      old.map((l, j) =>
        j === i
          ? {
              ...l,
              receivedQty: Math.max(
                0,
                Math.min(Number.MAX_SAFE_INTEGER, Math.trunc(n)),
              ),
            }
          : l,
      ),
    );
  }
  const totals = [items.length, ...statuses.map((s) => counts[s]), queued];
  return (
    <>
      {access&&<div role="status" style={{padding:12,background:"#e8f7ee",color:"#153e29"}}>{process.env.NEXT_PUBLIC_BILLING_ORIGIN === sandboxApi && "Sandbox · "}{access.sku} active </div>}
      <div className="intro">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1>Receiving workbench</h1>
            {source && (
              <span className="source" title={cleanText(source)}>
                {cleanText(source)}
              </span>
            )}
          </div>
          <p>
            Check PO variances and print barcode labels from received
            quantities.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            className="primary"
            disabled={busy}
            onClick={()=>{replace(SAMPLE_PO_ITEMS,"Sample PO");hqEvent('sample');hqEvent('result')}}
          >
            <FileSpreadsheet />
            Load Warehouse Sample PO
          </button>
          <button
            disabled={busy || !items.length}
            onClick={() => replace([], "")}
          >
            <Trash2 />
            Clear
          </button>
        </div>
      </div>
      <input
        ref={picker}
        type="file"
        hidden
        accept=".csv,.xlsx,.xls"
        onChange={(e) => {
          load(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button
        className={"drop " + (drag ? "drag" : "")}
        disabled={busy}
        onClick={() => picker.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          load(e.dataTransfer.files[0]);
        }}
      >
        <span>
          <UploadCloud />
        </span>
        <div>
          Drop your purchase order here or <b>browse files</b>
          <small>CSV, XLSX or XLS</small>
        </div>
      </button>
      {error && <aside role="alert">{error}</aside>}
      <details>
        <summary>Receiving and print preflight: {queued} eligible labels</summary>
        <p>Net received minus ordered: {summary.netVariance}. Zero receipts print nothing. Short and over lines use the actual quantity received.</p>
        {[100,1000,5000].map(limit=><p key={limit}>Capacity {limit}: {Math.min(queued,limit)} labels on {Math.ceil(Math.min(queued,limit)/(format==="avery-5160"?30:1))} sheets, {Math.max(0,queued-limit)} beyond this batch.</p>)}
        {invalid.map((line,i)=><p key={i}>{cleanText(line.sku)}: {validateCode128B(line.barcode)}</p>)}
      </details>
      <div className="metrics">
        {["Total Lines", ...statuses, "Labels Queued"].map((title, i) => {
          const Icon = Icons[i];
          return (
            <div className={"card " + tones[i]} key={title}>
              <div>
                <Icon size={17} />
                {title}
              </div>
              <strong>{totals[i]}</strong>
              {i === 4 && <small>Skipped</small>}
              {i === 5 && <small>by Received Qty</small>}
            </div>
          );
        })}
      </div>
      {!!cappedSkus.length && (
        <aside>
          <AlertTriangle />
          Safety cap of {cap || 0} applied to {cleanText(cappedSkus.join(", "))}
          . Extra labels are excluded.
        </aside>
      )}
      {!!invalid.length && (
        <aside>
          Code 128B requires printable ASCII (32 to 126). PDF skips invalid
          barcodes for {cleanText(invalid.map((l) => l.sku).join(", "))}.
        </aside>
      )}
      <div className="workspace">
        <section className="card receiving">
          <div className="panelhead">
            <h2>
              <ClipboardList />
              Receiving lines
            </h2>
            <div className="flex gap-2">
              <button
                disabled={!items.length}
                onClick={() =>
                  setItems(
                    items.map((l) => ({ ...l, receivedQty: l.orderedQty })),
                  )
                }
              >
                <CheckCheck />
                Match All to Ordered
              </button>
              <button
                disabled={!items.length}
                onClick={() =>
                  setItems(items.map((l) => ({ ...l, receivedQty: 0 })))
                }
              >
                <RotateCcw />
                Reset Received to 0
              </button>
            </div>
          </div>
          <div className="filters">
            {["All", ...statuses].map((s, i) => (
              <button
                key={s}
                aria-pressed={filter === s}
                onClick={() => setFilter(s)}
              >
                {s}
                <span>{totals[i]}</span>
              </button>
            ))}
          </div>
          <ScrollTable>
            <table>
              <thead>
                <tr>
                  {[
                    "Product / SKU",
                    "Ordered",
                    "Received Qty",
                    "Variance",
                    "Status",
                  ].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map(
                  ({
                    i,
                    sku,
                    productName,
                    orderedQty,
                    receivedQty,
                    variance,
                    status,
                    barcode,
                    lot,
                    location,
                  }) => {
                    const tone = tones[statuses.indexOf(status) + 1];
                    return (
                      <Fragment key={i}>
                        <tr>
                          <td>
                            <button
                              className="product"
                              aria-expanded={open === i}
                              onClick={() => setOpen(open === i ? null : i)}
                            >
                              <ChevronDown size={15} />
                              <span>
                                {cleanText(productName)}
                                <code className="whitespace-nowrap">
                                  {cleanText(sku)}
                                </code>
                              </span>
                            </button>
                          </td>
                          <td>{orderedQty}</td>
                          <td>
                            <div className="step">
                              <button
                                aria-label={"Decrease " + cleanText(sku)}
                                onClick={() => edit(i, receivedQty - 1)}
                                disabled={!receivedQty}
                              >
                                <Minus />
                              </button>
                              <input
                                aria-label={"Received Qty " + cleanText(sku)}
                                type="number"
                                inputMode="numeric"
                                min="0"
                                value={receivedQty}
                                onFocus={(e) => {
                                  setEditing(i);
                                  e.target.select();
                                }}
                                onBlur={() => setEditing(null)}
                                style={{
                                  width:
                                    Math.max(
                                      5,
                                      String(receivedQty).length + 2,
                                    ) + "ch",
                                }}
                                onChange={(e) => edit(i, +e.target.value)}
                              />
                              <button
                                aria-label={"Increase " + cleanText(sku)}
                                onClick={() => edit(i, receivedQty + 1)}
                              >
                                <Plus />
                              </button>
                            </div>
                          </td>
                          <td className={tone}>
                            {variance > 0 ? "+" : ""}
                            {variance}
                          </td>
                          <td>
                            <span className={"chip " + tone}>{status}</span>
                          </td>
                        </tr>
                        {open === i && (
                          <tr>
                            <td colSpan={5}>
                              Barcode{" "}
                              <code className="whitespace-nowrap">
                                {cleanText(barcode)}
                              </code>{" "}
                              &nbsp; Lot <code>{cleanText(lot || "N/A")}</code>{" "}
                              &nbsp; Location{" "}
                              <code>{cleanText(location || "N/A")}</code>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  },
                )}
              </tbody>
            </table>
          </ScrollTable>
          {!shown.length && (
            <p className="p-8 text-center">
              {items.length
                ? "No lines match this filter."
                : "Choose a purchase order or load the sample to start."}
            </p>
          )}
          <div className="totals">
            {summary.totalOrdered} ordered &nbsp; / &nbsp;{" "}
            {summary.totalReceived} received &nbsp; / &nbsp; Net variance{" "}
            {summary.netVariance > 0 ? "+" : ""}
            {summary.netVariance}
          </div>
        </section>
        <section className="card print">
          <h2>
            <Printer />
            Label setup
          </h2>
          <label>
            Label Format
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as LabelFormatId)}
            >
              {Object.entries(formats).map(([id, f]) => (
                <option key={id} value={id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Per-SKU Safety Cap
            <input
              type="number"
              min="0"
              inputMode="numeric"
              value={cap}
              onChange={(e) =>
                setCap(
                  e.target.value === ""
                    ? ""
                    : String(Math.max(0, Math.trunc(+e.target.value))),
                )
              }
            />
          </label>
          <label>
            Show Lot &amp; Print Date
            <input
              type="checkbox"
              role="switch"
              checked={details}
              onChange={() => setDetails(!details)}
            />
          </label>
          <div className="previewtitle">
            Label preview<span>Code 128B</span>
          </div>
          <Preview
            item={valid.lines.find((l) => l.labelsQueued)}
            format={format}
            details={details}
          />
          {valid.totalRawLabels > valid.labelsQueued && (
            <aside role="status">{`Per-SKU cap reduced queued labels from ${valid.totalRawLabels} to ${valid.labelsQueued}.`}</aside>
          )}
          {oversized ? (
            <aside role="alert">Split this batch into PDFs of at most 5,000 labels.</aside>
          ) : queued > labelLimit && (
            <aside>
              This plan exports the first {labelLimit} of {labels(queued)} per PDF
              batch. Full variance CSV exports are unlimited.
            </aside>
          )}
          <div className="batch">
            {oversized ? "Batch too large" : labels(Math.min(labelLimit, queued)) + " in PDF"} <span>{access?.sku||"Free Starter"}</span>
          </div>
          <button disabled={busy || !queued || oversized} className="primary" onClick={async () => {
            setBusy(true);
            if (access && !(await access.verify())) {
              setBusy(false);
              setError("Could not verify access. Open Purchases and choose a workspace again.");
              return;
            }
            await pdf();
          }}>
            <Download />
            Download Barcode Labels PDF
          </button>
          <button
            disabled={!items.length}
            onClick={()=>{download("stocklabel-variance-report.csv",exportVarianceCsv(items,+cap));hqEvent('export')}}
          >
            <FileDown />
            Export Variance Report CSV
          </button>
        </section>
      </div>
    </>
  );
}
