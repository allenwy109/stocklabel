import { billingOrigin, sandboxApi } from "./billingOrigin.mjs";
export function isBillingOrigin(api?: string) {
  return !!billingOrigin(api);
}

export async function hubRequest(
  api: string | undefined,
  product: string,
  path: string,
  args: Record<string, unknown>,
  unauthorized: () => void,
) {
  if (!isBillingOrigin(api)) throw Error("Invalid billing origin.");
  const r = await fetch(api + "/v1/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...args, product }),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
  });
  if (r.status === 401) {
    unauthorized();
    throw Error("Please verify your email again.");
  }
  if (!r.ok) {
    const failure = await r.json().catch(() => ({}));
    const code = typeof failure?.error === "string" ? failure.error : "";
    if (
      path === "account/activate" &&
      r.status === 409 &&
      code !== "manual_reissue_required"
    )
      throw Error(
        "Workspace unavailable. Choose an existing workspace for this PO or check your plan's available slots.",
      );
    throw Error(
      code === "commitment_mismatch"
        ? "This workspace belongs to different material. Activate a new slot or contact support for audited reissue."
        : code === "manual_reissue_required"
          ? "This historical workspace cannot be restored automatically. Contact support for audited reissue or retirement."
          : code === "commitment_required"
            ? "Material commitment required to activate this workspace."
            : r.status === 404 && path === "order-status"
              ? "Unknown order"
              : r.status === 403
                ? "Check your code or request a new one."
                : "Unable to complete this request. Please try again later.",
    );
  }
  const value = await r.json();
  if (value.sandbox !== (api === sandboxApi)) throw Error("Invalid billing response.");
  return value;
}

export function workspaceBinding(
  storage: Pick<Storage, "getItem" | "setItem">,
  workspace: string,
  id: string,
) {
  if (!id) throw Error("Load a PO before opening a workspace.");
  const key = "stocklabel:workspace:" + workspace;
  function check() {
    const existing = storage.getItem(key);
    if (existing !== null && existing !== id)
      throw Error(
        "This workspace belongs to another PO. Choose another workspace or activate a new one.",
      );
  }
  check();
  return {
    commit() {
      check();
      storage.setItem(key, id);
    },
    matches: () => storage.getItem(key) === id,
  };
}

export function consumeReturn(url: URL) {
  if (url.searchParams.get("billing") !== "return") return false;
  url.searchParams.delete("billing");
  return true;
}

export async function pollOrder(
  status: () => Promise<string>,
  signal: AbortSignal,
) {
  for (let attempt = 0; attempt < 10 && !signal.aborted; attempt++) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 2000));
    if (signal.aborted) break;
    const result = await status();
    if (["paid", "expired", "failed", "refunded", "suspended"].includes(result))
      return result;
  }
  return "pending";
}

export async function activationPayload(
  token: string, id: string, sku: string, workspace: string, project: string,
) {
  const v = "stocklabel:v1";
  const input = JSON.stringify([v, "commitment", project]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  const c = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  return { token, id, sku, workspace, commitment: { v, c } };
}
