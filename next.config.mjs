import { billingOrigin } from "./src/lib/billingOrigin.mjs";
export default {
  output: "export",
  env: {
    NEXT_PUBLIC_BILLING_ORIGIN: billingOrigin(
      process.env.NEXT_PUBLIC_BILLING_ORIGIN ?? process.env.NEXT_PUBLIC_BILLING_SANDBOX
    ),
  },
  trailingSlash: true,
  images: { unoptimized: true },
  experimental: { cpus: 2 },
  devIndicators: false,
};
