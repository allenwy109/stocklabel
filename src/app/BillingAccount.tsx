"use client";

import { lazy, Suspense } from "react";

export { useAccess } from "../lib/billingAccess";

const BillingSandbox = process.env.NEXT_PUBLIC_BILLING_SANDBOX
  ? lazy(() => import("./BillingSandbox"))
  : null;

export default function BillingAccount(props: {
  product: string;
  origin: string;
}) {
  return (
    BillingSandbox && (
      <Suspense fallback={null}>
        <BillingSandbox {...props} />
      </Suspense>
    )
  );
}
