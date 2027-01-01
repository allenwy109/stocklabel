import { it, expect } from "vitest";
import { lstatSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { base, routes } from "../src/lib/site";
const design = "/home/box/team-exchange/matrix10/stocklabel/design/";
const sha = (path: string) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");
it("preserves designer files", () => {
  for (const file of [
    "logo-lockup-light.svg",
    "logo-lockup-dark.svg",
    "logo-mark.svg",
    "favicon.svg",
    "logo.svg",
    "logo-dark.svg",
    "og-stocklabel.png",
  ]) {
    const hash = sha("public/" + file);
    if (existsSync(design)) expect(hash).toBe(sha(design + file));
  }
});
it("allows reviewed CI only and no API", () => {
  checkWorkflows();
  for (const path of ["src/app/api"])
    expect(existsSync(path)).toBe(false);

  function checkWorkflows() {
    for (const dir of ["public", "out"])
      expect(existsSync(dir + "/.github")).toBe(false);
    expect(readdirSync(".github")).toEqual(["workflows"]);
    const reviewed: Record<string, string> = {
      "billing-check.yml": "7a8aa66e47d03432c289d1667e8c78b30dd4afc1631ef271ba6a696d73ad6479",
    };
    if (existsSync("src/app/HqControls.tsx"))
      reviewed["hq-client.yml"] = "61a9d7853c59f4dbea5528dd80837d94cbf85406b962fd19cbb7bd8a8b70ca9e";
    expect(readdirSync(".github/workflows").sort()).toEqual(Object.keys(reviewed).sort());
    for (const [file, hash] of Object.entries(reviewed)) {
      const path = ".github/workflows/" + file;
      expect(lstatSync(path).isFile()).toBe(true);
      expect(createHash("sha256").update(readFileSync(path)).digest("hex")).toBe(hash);
    }
  }
});
for (const root of ["src", "public", ...(existsSync("out") ? ["out"] : [])]) {
  it("checks copy and links in " + root, () => {
    for (const file of readdirSync(root, {
      recursive: true,
      encoding: "utf8",
    })) {
      if (
        !(
          root === "out"
            ? /\.(html|xml|txt|svg)$/
            : /\.(tsx?|jsx?|css|html|xml|txt|svg|json)$/
        ).test(file)
      )
        continue;
      const content = readFileSync(root + "/" + file, "utf8");
      expect(content, file).not.toMatch(
        /[\u2013\u2014]|\.pages\.dev|\/\/(?:www\.)?aiotfy\.com\b|solo\.aiotfy\.com/i,
      );
      const checked = root === "src" && file === "app/HqControls.tsx"
        ? content.replace(/"https:\/\/events\.aiotfy\.com\/v1\/(?:events|feedback)"/g, '""')
        : content;
      for (const m of checked.matchAll(/https?:\/\/([\w.-]+\.aiotfy\.com)\b/g))
        expect(m[1]).toMatch(
          /^(stocklabel|localledger|tonefolio|w9ready|kitpick|memorialcard|depositproof|redact|visatimeline|bundleindex|briefdeck|seatpatch)\.aiotfy\.com$/,
        );
    }
  });
}
const paths = [
  "/",
  "/csv-template/",
  "/po-receiving-variance-checklist/",
  "/thermal-and-avery-label-sizes/",
  "/blank-received-quantity-defaults/",
  "/short-over-zero-received-statuses/",
  "/code-128-barcode-scan-check/",
  "/receiving-variance-report-resume-session/",
  "/per-sku-label-safety-cap/",
  "/pricing/",
  "/privacy/",
];
it("registers exactly the eleven canonical routes", () => {
  expect(Object.keys(routes).sort()).toEqual([...paths].sort());
});
for (const file of ["sitemap.xml", "robots.txt", "llms.txt"])
  it(file + " lists all pages", () => {
    const body = readFileSync("public/" + file, "utf8");
    expect(base).toBe("https://stocklabel.aiotfy.com");
    const urls = paths.map((path) => base + path);
    if (file === "sitemap.xml")
      expect(
        [...body.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]).sort(),
      ).toEqual(urls.sort());
    else
      for (const url of urls)
        expect(body).toContain(
          file === "robots.txt" ? "# " + url + "\n" : "](" + url + ")",
        );
    if (file === "llms.txt") expect(body).not.toContain("!");
  });
if (existsSync("out"))
  for (const path of Object.keys(routes))
    it("exports metadata for " + path, () => {
      const html = readFileSync("out" + path + "index.html", "utf8");
      for (const part of [
        'rel="canonical" href="' + base + path + '"',
        'property="og:url" content="' + base + path + '"',
        base + "/og-stocklabel.png",
        "summary_large_image",
        "mailto:stocklabel@aiotfy.com",
        "/favicon.svg",
      ])
        expect(html.includes(part), part).toBe(true);
    });

if (existsSync("out"))
  for (const path of [
    "/receiving-variance-report-resume-session/",
    "/per-sku-label-safety-cap/",
  ])
    it("enforces CL-018 GEO Wave 2 red lines on " + path, () => {
      const html = readFileSync("out" + path + "index.html", "utf8");
      const visible = html
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<!--[^]*?-->/g, "")
        .replace(/<[^>]+>/g, " ");
      expect(visible).not.toMatch(/[\u2013\u2014!$]|\b(?:prices?|offers?|trial|aggregateRating|reviews|HIPAA|SOC\s?2|GDPR|ROI)\b|\.pages\.dev|\.vercel\.app|\.github\/workflows/i);
      const main = html.match(/<article>[\s\S]*?<\/article>/i)?.[0] ?? "";
      expect(main).toContain("<th>Symptom</th>".replace("<th>", '<th scope="col">'));
      expect(main).toContain('<th scope="col">Likely cause</th>');
      expect(main).toContain('<th scope="col">What to check or fix</th>');
      expect(main).not.toContain('href="/pricing/"');
      expect(main).toContain("Sample PO");
    });
