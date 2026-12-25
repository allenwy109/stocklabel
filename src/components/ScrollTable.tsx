"use client";
import { useEffect, useRef, useState } from "react";
import { MoveHorizontal, Download } from "lucide-react";
import { SAMPLE_PO_CSV } from "@/lib/po-parser";
import { download } from "@/lib/csv-export";
export function SampleButton() {
  return (
    <button
      className="primary"
      onClick={() => download("stocklabel-po-template.csv", SAMPLE_PO_CSV)}
    >
      <Download />
      Download Sample PO CSV
    </button>
  );
}
export function ScrollTable({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null),
    [hint, set] = useState(false);
  useEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(() =>
      set(el.scrollWidth > el.clientWidth),
    );
    observer.observe(el);
    observer.observe(el.firstElementChild!);
    return () => observer.disconnect();
  }, []);
  return (
    <>
      {hint && (
        <small className="flex items-center gap-2 p-3">
          <MoveHorizontal size={16} /> Swipe horizontally to view all columns
        </small>
      )}
      <div className="overflow-auto" ref={ref}>
        {children}
      </div>
    </>
  );
}
