"use client";
import { hqEvent } from "./HqControls";
import { useBillingPanel } from "./useBillingPanel";
import { sandboxApi } from "../lib/billingOrigin.mjs";
import { buyerKey, currentReceipt, pollLiveReturn } from "../lib/liveCheckout";
import { useEffect, useRef, useState } from "react";
import {
  requireProject,
  getAccess,
  publish,
  type Access,
} from "../lib/billingAccess";
import {
  activationPayload,
  consumeReturn,
  hubRequest,
  isBillingOrigin,
  pollOrder,
  workspaceBinding,
} from "../lib/billingSandbox";

const plans: [string, number, string, number][] = [
  ["warehouse", 1900, "Single Warehouse · 1,000 labels per PDF", 0],
  ["multi", 2900, "Multi-Location · 5,000 labels per PDF", 0],
];
type Order = {
  workspace_ids: string[];
  id: string;
  sku: string;
  status: string;
  active: boolean;
  manageable: boolean;
  amount_minor: number;
  currency: string;
  created_at: string;
  paid_until: string | null;
  cancel_at_period_end: boolean;
};

export default function BillingSandbox({
  product,
  origin,
}: {
  product: string;
  origin: string;
}) {
  const api = process.env.NEXT_PUBLIC_BILLING_ORIGIN;
  const sandbox = api === sandboxApi;
  const [show, setShow] = useState(false);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [token, setToken] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [host, setHost] = useState(false);
  const panel = useBillingPanel(host, show, notice, setShow, setNotice);

  const session = useRef(0);
  const [returning, setReturning] = useState(false);
  const pendingKey = "billing:test:" + product + ":pending";

  useEffect(() => {
    if (window.location.origin !== origin || !isBillingOrigin(api)) return;
    setHost(true);
    const url = new URL(location.href);
    if (url.searchParams.has("billing")) setShow(true);
    if (!consumeReturn(url)) return;
    history.replaceState(history.state, "", url.href);
    setReturning(true);
  }, [origin, api]);

  useEffect(() => {
    if (!returning) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function checkPayment() {
      if (!sandbox) return pollLiveReturn(product, info => call("order-status", info), () => signal.aborted, setNotice);
      const sku =
        sessionStorage.getItem(pendingKey) ??
        plans.find(([s]) =>
          sessionStorage.getItem("billing:test:" + product + ":" + s),
        )?.[0];
      if (!sku || !plans.some(([s]) => s === sku)) return;
      const key = "billing:test:" + product + ":" + sku;
      const raw = sessionStorage.getItem(key);
      if (!raw) return;
      const info = JSON.parse(raw);
      setNotice("Checking payment…");
      const status = await pollOrder(
        async () => (await call("order-status", info)).status,
        signal,
      );
      if (signal.aborted || sessionStorage.getItem(key) !== raw) return;
      if (status === "suspended") {
        setNotice("Payment suspended. Contact support before retrying.");
        return;
      }
      if (status === "pending") {
        setNotice("Payment pending. Refresh purchases later.");
        return;
      }
      sessionStorage.removeItem(key);
      sessionStorage.removeItem(pendingKey);
      setNotice(
        status === "paid"
          ? "Payment received. Verify your email to see purchases."
          : "Checkout expired. Try again.",
      );
    }
    void checkPayment().catch((e) => {
      if (!signal.aborted) setNotice(e.message);
    });
    return () => controller.abort();
  }, [returning, pendingKey]);

  async function openOrder(o: Order, workspace: string) {
    const version = session.current;
    const project = requireProject();
    const binding = workspaceBinding(localStorage, workspace, project);
    if (
      !binding.matches() &&
      !confirm(
        "Bind this workspace to the loaded PO? Billing receives a random workspace ID and a PO fingerprint.",
      )
    )
      return;
    const args = await activationPayload(token, o.id, o.sku, workspace, project);
    async function activate() {
      if (project !== requireProject()) throw Error("The PO changed.");
      const grant = await call("account/activate", args);
      if (
        grant.sku !== o.sku ||
        grant.workspace !== workspace ||
        grant.active === false
      )
        throw Error("Invalid access response");
      if (project !== requireProject())
        throw Error("The PO changed. Choose a workspace again.");
    }
    await activate();
    if (version !== session.current) return;
    binding.commit();
    const access: Access = {
      id: o.id,
      sku: o.sku,
      workspace,
      chooseWorkspace() {
        setShow(true);
        setNotice(
          "Choose a workspace for this PO or activate a new one if a slot is available.",
        );
        document.getElementById("billing-account")?.scrollIntoView();
      },
      async verify() {
        if (getAccess() !== access) return false;
        try {
          await activate();
          if (!binding.matches()) throw Error("Workspace changed");
          return getAccess() === access;
        } catch {
          if (getAccess() === access) {
            publish(null);
            setNotice("Access expired. Refresh purchases or sign in again.");
          }
          return false;
        }
      },
    };
    publish(access);
    setNotice("Workspace active. Return to the workbench.");
    await refresh(token);
  }
  useEffect(() => {
    if (!token) return;
    const check = () => {
      void getAccess()?.verify();
    };
    const timer = setInterval(check, 30000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
      publish(null);
    };
  }, [token]);
  if (!host || !isBillingOrigin(api)) return null;
  async function call(path: string, args: Record<string, unknown>) {
    const version = session.current;
    const value = await hubRequest(api, product, path, args, () => {
      if (version === session.current) {
        reset();
        setShow(true);
        setNotice("Please verify your email again.");
      }
    });
    if (version !== session.current)
      throw Error("Please verify your email again.");
    return value;
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await action();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function checkout(pilot: string) {
    if (!sandbox) hqEvent("checkout_click");
    const key = sandbox ? "billing:test:" + product + ":" + pilot : await buyerKey(product, pilot, email);
    let info = JSON.parse(sessionStorage.getItem(key) || "null");
    if (!info) {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      info = {
        id: crypto.randomUUID(),
        sku: pilot,
        claim: btoa(String.fromCharCode(...bytes))
          .replaceAll("+", "-")
          .replaceAll("/", "_")
          .replaceAll("=", ""),
      };
      sessionStorage.setItem(key, JSON.stringify(info));
    } else {
      const state = await call("order-status", info).catch((e) => {
        if (e.message !== "Unknown order") throw e;
        return { status: "pending" };
      });
      if (state.status === "suspended") {
        setNotice("Payment suspended. Contact support before retrying.");
        return;
      }
      if (state.status === "paid") {
        sessionStorage.removeItem(key);
        setNotice("Payment received. Verify your email to see purchases.");
        return;
      }
      if (["expired", "failed", "refunded"].includes(state.status)) {
        sessionStorage.removeItem(key);
        setNotice("Checkout expired. Try again.");
        return;
      }
    }
    const data = await call("checkout", sandbox ? { ...info, token } : { ...info, token, email });
    const url = new URL(data.url);
    if (data.id !== info.id || url.origin !== "https://checkout.stripe.com")
      throw Error("Invalid checkout.");
    if (sandbox) sessionStorage.setItem(pendingKey, pilot);
    else sessionStorage.setItem(currentReceipt(product), key);
    if (!sandbox) hqEvent("checkout_open");
    location.assign(url.href);
  }
  async function refresh(key: string) {
    const data = await call("account/history", { token: key });
    const current = getAccess();
    if (
      current &&
      !data.orders.some((o: Order) => o.id === current?.id && o.active)
    )
      publish(null);
    setOrders(data.orders);
  }
  function reset() {
    session.current++;
    publish(null);
    setOrders([]);
    setToken("");
    setSent(false);
    setCode("");
    setEmail("");
    setNotice("");
  }
  return (
    <aside
      ref={panel} tabIndex={-1} id="billing-account"
      aria-label={sandbox ? "Sandbox billing" : "Billing"}
      style={{
        margin: "20px auto",
        maxWidth: 600,
        padding: 16,
        color: "#172330",
        background: "white",
        border: "1px solid #bbc6d2",
        borderRadius: 12,
      }}
    >
      <button type="button" aria-expanded={show} onClick={() => setShow(!show)}>
        Purchases &amp; subscriptions{sandbox && " · Sandbox"}
      </button>
      {show && (
        <div style={{ display: "grid", gap: 12, paddingTop: 12 }}>
          {!token ? (
            <form
              style={{ display: "grid", gap: 8 }}
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  if (!sent) {
                    await call("account/request", { email });
                    setSent(true);
                    setNotice(
                      sandbox ? "Check your test mailbox. Codes expire in 10 minutes." : "Check your email. Codes expire in 10 minutes.",
                    );
                    return;
                  }
                  const data = await call("account/verify", { email, code });
                  setCode("");
                  setToken(data.token);
                  await refresh(data.token);
                });
              }}
            >
              <p>Verify your email to check out or restore purchases.</p>
              <label>
                Purchase email{" "}
                <input
                  type="email"
                  autoComplete="email"
                  required
                  readOnly={sent}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              {sent && (
                <label>
                  Verification code{" "}
                  <input
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{8}"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </label>
              )}
              <button disabled={busy}>
                {sent ? "Verify email" : "Email me a code"}
              </button>
              {sent && (
                <button type="button" disabled={busy} onClick={reset}>
                  Start again
                </button>
              )}
            </form>
          ) : (
            <>
              {plans.map(([sku, cents, label]) => (
                <button
                  key={sku}
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => checkout(sku))}
                >
                  {sandbox && "Test "}{label} · US${(cents / 100).toFixed(2)}{" "}
                  {product === "stocklabel" ? "/ month" : "once"} + applicable tax
                </button>
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => refresh(token))}
              >
                Refresh purchases
              </button>
              {orders.length === 0 && !busy && !notice && (
                <p>No purchases found for this product.</p>
              )}
              {orders.map((o) => (
                <div key={o.id}>
                  <strong>
                    {o.sku} · {o.status}
                  </strong>
                  <p>
                    {o.created_at.slice(0, 10)} · {o.currency.toUpperCase()}{" "}
                    {(o.amount_minor / 100).toFixed(2)} before tax ·{" "}
                    {o.active ? "Access active" : "Access inactive"}
                  </p>
                  {o.paid_until && (
                    <p>
                      {o.cancel_at_period_end ? "Ends" : "Paid through"}{" "}
                      {o.paid_until.slice(0, 10)}
                    </p>
                  )}
                  {o.active && (
                    <div>
                      {(o.workspace_ids || []).map((w, i) => (
                        <button
                          type="button"
                          disabled={busy}
                          key={w}
                          onClick={() => run(() => openOrder(o, w))}
                        >
                          Open {"workspace " + (i + 1)}
                        </button>
                      ))}
                      {plans
                        .filter(([s]) => s === o.sku)
                        .map(([, , , slots]) =>
                          !slots || o.workspace_ids.length < slots ? (
                            <button
                              type="button"
                              key={o.id}
                              disabled={busy}
                              onClick={() =>
                                run(async () => {
                                  await openOrder(o, crypto.randomUUID());
                                })
                              }
                            >
                              {slots
                                ? "Activate new (" +
                                  (slots - o.workspace_ids.length) +
                                  " left)"
                                : "Activate new workspace"}
                            </button>
                          ) : null,
                        )}
                    </div>
                  )}
                  {o.manageable && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const data = await call("account/portal", {
                            token,
                            id: o.id,
                          });
                          const url = new URL(data.url);
                          if (url.origin !== "https://billing.stripe.com")
                            throw Error("Invalid portal.");
                          location.assign(url.href);
                        })
                      }
                    >
                      Manage subscription
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    try {
                      await call("account/logout", { token });
                    } finally {
                      reset();
                    }
                  })
                }
              >
                Sign out
              </button>
            </>
          )}
          <span role="status">{busy ? "Working…" : notice}</span>
        </div>
      )}
    </aside>
  );
}
