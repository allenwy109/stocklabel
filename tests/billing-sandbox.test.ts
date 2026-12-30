import { afterEach, expect, it, vi } from "vitest";
import {
  consumeReturn,
  hubRequest,
  isBillingOrigin,
  pollOrder,
  workspaceBinding,
} from "../src/lib/billingSandbox";
import {
  getAccess,
  getBatch,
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
  vi.useRealTimers();
});

it("sends requests only to the exact sandbox origin", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  expect(isBillingOrigin(hub)).toBe(true);
  for (const url of [
    undefined,
    "https://billing.aiotfy.com",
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

it("persists only a digest after activation and prevents rebinding an occupied slot", async () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  };
  const slot = crypto.randomUUID();
  const first = await workspaceBinding(storage, slot, "private PO");
  const concurrent = await workspaceBinding(storage, slot, "other");
  expect(data.size).toBe(0);
  first.commit();
  expect(JSON.stringify([...data])).not.toContain("private PO");
  expect((await workspaceBinding(storage, slot, "private PO")).matches()).toBe(
    true,
  );
  expect(() => concurrent.commit()).toThrow("another PO");
  await expect(workspaceBinding(storage, slot, "other")).rejects.toThrow(
    "another PO",
  );
  expect(
    (await workspaceBinding(storage, crypto.randomUUID(), "other")).matches(),
  ).toBe(false);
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
