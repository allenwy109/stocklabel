import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import {
  consumeReturn,
  activationPayload,
  hubRequest,
  isBillingOrigin,
  pollOrder,
  workspaceBinding,
} from "../src/lib/billingSandbox";
import {
  getAccess,
  getBatch,
  projectDigest,
  requireProject,
  publish,
  selectBatch,
  verifiedLabelLimit,
} from "../src/lib/billingAccess";
import { SAMPLE_PO_ITEMS } from "../src/lib/po-parser";

const hub = "https://billing-sandbox.aiotfy.com";
const access = () => ({
  id: "order",
  sku: "warehouse",
  workspace: crypto.randomUUID(),
  verify: vi.fn(async () => true),
  chooseWorkspace: vi.fn(),
});

afterEach(() => {
  publish(null);
  selectBatch([], true);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it("sends requests only to the allowed billing origins", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  expect(isBillingOrigin(hub)).toBe(true);
  for (const url of [
    undefined,
    "https://billing.aiotfy.com/",
    "https://sub.billing-sandbox.aiotfy.com",
    hub + "/",
    hub + ":443",
    hub + ".example.org",
    hub + "@example.org",
    hub.replace("https:", "http:"),
  ]) {
    await expect(
      hubRequest(url, "stocklabel", "account/history", {}, vi.fn()),
    ).rejects.toThrow("origin");
  }
  expect(fetch).not.toHaveBeenCalled();
});

it("awaits fresh verification for each paid PDF and blocks a denied export", async () => {
  const paid = access();
  expect(await verifiedLabelLimit(null)).toBe(100);
  expect(await verifiedLabelLimit(paid)).toBe(1000);
  paid.sku = "multi";
  expect(await verifiedLabelLimit(paid)).toBe(5000);
  paid.verify.mockResolvedValueOnce(false);
  expect(await verifiedLabelLimit(paid)).toBeNull();
  expect(paid.verify).toHaveBeenCalledTimes(3);
});

it("keeps a reloaded PO and requires consent and workspace selection to switch batches", () => {
  const paid = access();
  selectBatch(SAMPLE_PO_ITEMS);
  publish(paid);
  const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
  vi.stubGlobal("confirm", confirm);
  expect(selectBatch(structuredClone(SAMPLE_PO_ITEMS))).toBe(true);
  expect(confirm).not.toHaveBeenCalled();
  const before = getBatch();
  const other = [{ ...SAMPLE_PO_ITEMS[0], lot: "new lot" }];
  expect(selectBatch(other)).toBe(false);
  expect(getBatch()).toBe(before);
  expect(getAccess()).toBe(paid);
  expect(selectBatch(other)).toBe(true);
  expect(getAccess()).toBeNull();
  expect(paid.chooseWorkspace).toHaveBeenCalledOnce();
});

it("requires the current PO digest in session storage for activation", async () => {
  vi.stubEnv("NEXT_PUBLIC_BILLING_ORIGIN", hub);
  const data = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
  const key = "aiotfy-billing-project";
  selectBatch(SAMPLE_PO_ITEMS);
  const digest = await projectDigest(JSON.stringify(SAMPLE_PO_ITEMS));
  await vi.waitFor(() => expect(requireProject()).toBe(digest));
  expect([...data]).toEqual([[key, digest]]);
  data.delete(key);
  expect(requireProject).toThrow("Load a PO");
  data.set(key, "different");
  expect(requireProject).toThrow("Load a PO");
  selectBatch([]);
  expect(data.has(key)).toBe(false);
  expect(requireProject).toThrow("Load a PO");
});

it("persists only a digest after activation and prevents rebinding an occupied slot", async () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  };
  const slot = crypto.randomUUID();
  const po = await projectDigest("private PO");
  const other = await projectDigest("other");
  const first = workspaceBinding(storage, slot, po);
  const concurrent = workspaceBinding(storage, slot, other);
  expect(data.size).toBe(0);
  first.commit();
  expect(JSON.stringify([...data])).not.toContain("private PO");
  expect(workspaceBinding(storage, slot, po).matches()).toBe(true);
  expect(() => concurrent.commit()).toThrow("another PO");
  expect(() => workspaceBinding(storage, slot, other)).toThrow("another PO");
  expect(workspaceBinding(storage, crypto.randomUUID(), other).matches()).toBe(
    false,
  );
});

it("consumes only the return parameter and caps pending payment checks", async () => {
  vi.useFakeTimers();
  const url = new URL(
    "https://stocklabel.aiotfy.com/?billing=return&keep=yes#po",
  );
  expect(consumeReturn(url)).toBe(true);
  expect(url.search + url.hash).toBe("?keep=yes#po");
  expect(consumeReturn(url)).toBe(false);
  const status = vi.fn(async () => "pending");
  const signal = new AbortController().signal;
  const pending = pollOrder(status, signal);
  await vi.runAllTimersAsync();
  expect(await pending).toBe("pending");
  expect(status).toHaveBeenCalledTimes(10);
  status.mockResolvedValueOnce("paid");
  expect(await pollOrder(status, signal)).toBe("paid");
  expect(status).toHaveBeenCalledTimes(11);
});

it("runs session reset immediately on Hub 401", async () => {
  publish(access());
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 401 })),
  );
  const reset = vi.fn(() => publish(null));
  await expect(
    hubRequest(hub, "stocklabel", "account/activate", { token: "test" }, reset),
  ).rejects.toThrow("verify your email");
  expect(reset).toHaveBeenCalledOnce();
  expect(getAccess()).toBeNull();
});

it("runs billing checks on pull requests", () => {
  const workflow = readFileSync(".github/workflows/billing-check.yml", "utf8");
  for (const step of ["pull_request", "npm run typecheck", "npm test"])
    expect(workflow).toContain(step);
});

it("offers plans only after verification and sends the token only on checkout", () => {
  const source = readFileSync("src/app/BillingSandbox.tsx", "utf8");
  const [signedOut, signedIn] = source.split("{!token ? (")[1].split(") : (");
  expect(signedOut).toContain("Verify your email to check out");
  expect(signedOut).not.toContain("checkout(sku)");
  expect(signedIn).toContain("checkout(sku)");
  expect(source).toContain('call("checkout", sandbox ? { ...info, token } : { ...info, token, email })');
  expect(source.match(/call\("order-status", info\)/g)).toHaveLength(3);
});

it.each([
  [
    "manual reissue",
    JSON.stringify({ error: "manual_reissue_required" }),
    "This historical workspace cannot be restored automatically. Contact support for audited reissue or retirement.",
  ],
  [
    "other conflict",
    JSON.stringify({ error: "other_conflict" }),
    "Workspace unavailable. Choose an existing workspace for this PO or check your plan's available slots.",
  ],
  [
    "commitment mismatch",
    JSON.stringify({ error: "commitment_mismatch" }),
    "Workspace unavailable. Choose an existing workspace for this PO or check your plan's available slots.",
  ],
  [
    "empty body",
    null,
    "Workspace unavailable. Choose an existing workspace for this PO or check your plan's available slots.",
  ],
  [
    "non-JSON body",
    "Conflict",
    "Workspace unavailable. Choose an existing workspace for this PO or check your plan's available slots.",
  ],
  [
    "null body",
    "null",
    "Workspace unavailable. Choose an existing workspace for this PO or check your plan's available slots.",
  ],
])("maps activation 409 with %s", async (_name, body, message) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(body, { status: 409 })),
  );
  await expect(
    hubRequest(hub, "stocklabel", "account/activate", {}, vi.fn()),
  ).rejects.toThrow(new Error(message));
});

it("stops polling on suspension", async () => {
  const check = vi.fn(async () => "suspended");
  expect(await pollOrder(check, new AbortController().signal)).toBe("suspended");
  expect(check).toHaveBeenCalledTimes(1);
});

it.each(["warehouse", "multi"])("commits %s to the PO independently of workspace", async sku => {
  const payload = (workspace: string, project: string) =>
    activationPayload("token", "order", sku, workspace, project);
  const { commitment } = await payload("one", "PO A");
  expect(commitment).toEqual({ v: "stocklabel:v1", c: expect.stringMatching(/^[a-f0-9]{64}$/) });
  expect((await payload("two", "PO A")).commitment).toEqual(commitment);
  expect((await payload("one", "PO B")).commitment).not.toEqual(commitment);
});
