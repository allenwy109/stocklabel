import { useSyncExternalStore } from "react";
import type { PoItem } from "./po-parser";

export type Access = {
  sku: string;
  id: string;
  workspace: string;
  verify: () => Promise<boolean>;
  chooseWorkspace: () => void;
};

let current: Access | null = null;
let batch = "";
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function publish(value: Access | null) {
  current = value;
  listeners.forEach((fn) => fn());
}
export const getAccess = () => current;
export const getBatch = () => batch;
export function useAccess() {
  return useSyncExternalStore(subscribe, getAccess, () => null);
}

// Snapshot the imported PO only. Counting received items does not switch batches.
export function selectBatch(items: PoItem[], unloading = false) {
  const next = items.length ? JSON.stringify(items) : "";
  if (next === batch) return true;
  const access = current;
  if (
    access &&
    !unloading &&
    !confirm(
      "Changing batches ends paid access for this PO. Choose a workspace for the new batch in Purchases. Continue?",
    )
  )
    return false;
  batch = next;
  if (access) {
    publish(null);
    if (!unloading) access.chooseWorkspace();
  }
  return true;
}

export function getLabelLimit(access: Access | null) {
  return access?.sku === "multi" ? 5000 : access ? 1000 : 100;
}

export async function verifiedLabelLimit(access: Access | null) {
  if (access && !(await access.verify())) return null;
  return getLabelLimit(access);
}
