import { MAX_PDF_LABELS } from "./variance";
import { useEffect, useSyncExternalStore } from "react";
import type { PoItem } from "./po-parser";

export async function projectDigest(snapshot: string) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(snapshot),
  );
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
}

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
export function useAccess(initial: PoItem[]) {
  const access = useSyncExternalStore(subscribe, getAccess, () => null);
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_BILLING_SANDBOX) return;
    selectBatch(initial);
    return () => {
      selectBatch([], true);
    };
  }, [initial]);
  return { access, selectBatch, labelLimit: getLabelLimit(access) };
}

const projectKey = "aiotfy-billing-project";
let project = "";

async function saveProject(snapshot: string) {
  try {
    sessionStorage.removeItem(projectKey);
    if (!snapshot) return;
    const id = await projectDigest(snapshot);
    if (snapshot !== batch) return;
    sessionStorage.setItem(projectKey, id);
    project = id;
  } catch {
    // Storage may be disabled. Keep free exports available.
  }
}

export function requireProject() {
  if (!project || sessionStorage.getItem(projectKey) !== project)
    throw Error(
      "Load a PO and enable session storage before opening a workspace.",
    );
  return project;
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
  project = "";
  if (process.env.NEXT_PUBLIC_BILLING_SANDBOX) void saveProject(next);
  if (access) {
    publish(null);
    if (!unloading) access.chooseWorkspace();
  }
  return true;
}

export function getLabelLimit(access: Access | null) {
  return access?.sku === "multi" ? MAX_PDF_LABELS : access ? 1000 : 100;
}

export async function verifiedLabelLimit(access: Access | null) {
  if (access && !(await access.verify())) return null;
  return getLabelLimit(access);
}
