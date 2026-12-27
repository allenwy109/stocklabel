import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { it, expect } from "vitest";
import { base, routes, primaryRoutes } from "../src/lib/site";
import { homeFaq, guideRoutes } from "../src/lib/geo-data";

// Reuse Next's bundled HTML parser so the export checks run offline.
const { parse } = createRequire(import.meta.url)(
  "next/dist/compiled/node-html-parser",
);
const matrix = {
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
};

it("publishes all six approved workbench FAQs in llms.txt", () => {
  const index = readFileSync("public/llms.txt", "utf8");
  expect(homeFaq).toHaveLength(6);
  for (const [q, a] of homeFaq)
    expect(index).toContain("### " + q + "\n\n" + a);
});

if (existsSync("out"))
  for (const path of Object.keys(routes)) {
    const home = path === "/";
    const guide = path !== "/pricing/" && path !== "/privacy/";
    const root = parse(readFileSync("out" + path + "index.html", "utf8"));
    const elements = (selector: string): Element[] =>
      root.querySelectorAll(selector);
    const texts = (selector: string) =>
      elements(selector).map((el) => el.textContent);
    const links = (selector: string) =>
      elements(selector + " a").map((el) => el.getAttribute("href"));

    it("checks navigation and rendered copy on " + path, () => {
      expect(links("header nav")).toEqual(primaryRoutes);
      const footer = links("footer");
      for (const url of Object.keys(routes)) expect(footer).toContain(url);
      expect(footer).toContain("mailto:stocklabel@aiotfy.com");
      expect(
        elements('footer a[href^="https://"]').map((el) => [
          el.textContent,
          el.getAttribute("href"),
        ]),
      ).toEqual(Object.entries(matrix));
      if (guide)
        for (const url of guideRoutes)
          if (url !== path) expect(links("main")).toContain(url);
      expect(
        elements('[src^="http"],link[rel="stylesheet"][href^="http"]'),
      ).toHaveLength(0);
      const copy = parse(root.toString());
      for (const el of copy.querySelectorAll("script,style,template,[hidden]"))
        el.remove();
      expect(copy.querySelector("body").textContent).not.toMatch(
        /[!\u2013\u2014]/,
      );
    });

    it("checks JSON-LD against visible content on " + path, () => {
      const schemas = elements('script[type="application/ld+json"]').map((el) =>
        JSON.parse(el.textContent!),
      );
      const types = home
        ? ["SoftwareApplication", "VideoObject"]
        : ["BreadcrumbList"];
      if (guide) types.push("FAQPage", "HowTo");
      expect(schemas.map((s) => s["@type"]).sort()).toEqual(types.sort());
      for (const schema of schemas) {
        expect(schema["@context"]).toBe("https://schema.org");
        if (path !== "/pricing/")
          expect(JSON.stringify(schema)).not.toMatch(
            /"(aggregateRating|review|offers|price)":/i,
          );
      }
      const schema = (type: string) => schemas.find((s) => s["@type"] === type);
      if (home) {
        expect(schema("SoftwareApplication")).toMatchObject({
          name: "StockLabel",
          url: base + "/",
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web Browser",
          publisher: { "@type": "Organization", name: "Aiotfy" },
          description: expect.stringMatching(/./),
          featureList: expect.arrayContaining([expect.any(String)]),
        });
        expect(texts("main dt")).toEqual(homeFaq.map(([q]) => q));
        expect(texts("main dd")).toEqual(homeFaq.map(([, a]) => a));
      } else {
        expect(schema("BreadcrumbList").itemListElement).toEqual([
          { "@type": "ListItem", position: 1, name: "Home", item: base + "/" },
          {
            "@type": "ListItem",
            position: 2,
            name: texts("main h1")[0],
            item: base + path,
          },
        ]);
      }
      if (!guide) return;
      const questions = texts("main dt"),
        answers = texts("main dd");
      expect(questions.length).toBeGreaterThan(0);
      expect(questions).toHaveLength(answers.length);
      expect(schema("FAQPage").mainEntity).toEqual(
        questions.map((name, i) => ({
          "@type": "Question",
          name,
          acceptedAnswer: { "@type": "Answer", text: answers[i] },
        })),
      );
      const steps = texts(home ? ".help .card p" : "article ol li");
      const names = texts(".help .card h3");
      expect(steps.length).toBeGreaterThan(0);
      expect(texts("main h2")).toContain(schema("HowTo").name);
      expect(schema("HowTo").step).toEqual(
        steps.map((text, i) => ({
          "@type": "HowToStep",
          position: i + 1,
          text,
          ...(home ? { name: names[i] } : {}),
        })),
      );
    });
  }
