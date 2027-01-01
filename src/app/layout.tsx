import BillingAccount from "./BillingAccount";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { routes } from "@/lib/site";
export const metadata = { icons: { icon: "/favicon.svg" } };
import HqControls, {RelatedTool} from "./HqControls";
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Nav />
        <main className="wrap">{children}</main>
        <RelatedTool /><HqControls />
        <footer>
          <div className="wrap">
            <div className="flex flex-wrap items-center gap-3">
              <a href="/">
                <img
                  src="/logo-lockup-light.svg"
                  alt="StockLabel"
                  width={228}
                  height={64}
                  className="h-8 w-auto"
                />
              </a>
              <span>by Aiotfy</span>
              <a className="sm:ml-auto" href="mailto:stocklabel@aiotfy.com">
                stocklabel@aiotfy.com
              </a>
            </div>
            <div>
              {Object.entries(routes).map(([url, label]) => (
                <a key={url} href={url}>
                  {label}
                </a>
              ))}
            </div>
            <div>
              {Object.entries({
                LocalLedger: "https://localledger.aiotfy.com",
                Tonefolio: "https://tonefolio.aiotfy.com",
                W9Ready: "https://w9ready.aiotfy.com",
                KitPick: "https://kitpick.aiotfy.com",
                MemorialCard: "https://memorialcard.aiotfy.com",
                DepositProof: "https://depositproof.aiotfy.com",
                RedactLocal: "https://redact.aiotfy.com",
                VisaTimeline: "https://visatimeline.aiotfy.com",
                BundleIndex: "https://bundleindex.aiotfy.com",
                BriefDeck: "https://briefdeck.aiotfy.com",
                SeatPatch: "https://seatpatch.aiotfy.com",
                "Sutra Vedic": "https://sutravedic.com",
              }).map(([name, href]) => (
                <a key={name} href={href}>
                  {name}
                </a>
              ))}
            </div>
          </div>
        </footer>
      <BillingAccount product="stocklabel" origin="https://stocklabel.aiotfy.com" />
      </body>
    </html>
  );
}
