"use client";

import { lazy, Suspense } from "react";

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
