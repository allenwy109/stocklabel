import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { routes } from "@/lib/site";
export const metadata = { icons: { icon: "/favicon.svg" } };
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
              {[
                "LocalLedger",
                "Tonefolio",
                "W9Ready",
                "KitPick",
                "MemorialCard",
                "Sutra Vedic",
              ].map((name) => (
                <a
                  key={name}
                  href={
                    name === "Sutra Vedic"
                      ? "https://sutravedic.com"
                      : "https://" + name.toLowerCase() + ".aiotfy.com"
                  }
                >
                  {name}
                </a>
              ))}
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
