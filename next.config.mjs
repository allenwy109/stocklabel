export default {
  output: "export",
  env: {
    NEXT_PUBLIC_BILLING_SANDBOX: process.env.NEXT_PUBLIC_BILLING_SANDBOX || "",
  },
  trailingSlash: true,
  images: { unoptimized: true },
  experimental: { cpus: 2 },
  devIndicators: false,
};
