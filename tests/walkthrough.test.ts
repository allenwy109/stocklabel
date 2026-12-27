import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import sharp from "sharp";
import { expect, it } from "vitest";

const poster = "/yt-walkthrough-poster.webp";
for (const dir of ["public", ...(existsSync("out") ? ["out"] : [])]) {
  it("keeps attribution paths as internal rewrites in " + dir, () => {
    expect(readFileSync(dir + "/_redirects", "utf8")).toBe(
      "/yt/profile / 200\n/yt/profile/ / 200\n/yt/yt-006 / 200\n/yt/yt-006/ / 200\n",
    );
    for (const file of ["/llms.txt", "/sitemap.xml"])
      expect(readFileSync(dir + file, "utf8")).not.toContain("/yt/");
  });

  it("ships a lightweight portrait WebP in " + dir, async () => {
    const bytes = readFileSync(dir + poster);
    expect(bytes.length).toBeLessThanOrEqual(102400);
    expect(await sharp(bytes).metadata()).toMatchObject({
      format: "webp",
      width: 540,
      height: 960,
    });
  });
}

if (existsSync("out")) {
  const { parse } = createRequire(import.meta.url)(
    "next/dist/compiled/node-html-parser",
  );
  const root = parse(readFileSync("out/index.html", "utf8"));
  const section = root.querySelector(".help .walkthrough");

  it("exports a local play button below the workbench without loading a player", () => {
    expect(root.querySelector(".workspace ~ .help .walkthrough")).toBeTruthy();
    expect(root.querySelector("iframe")).toBeNull();
    expect(
      root.querySelector(
        'link[href*="youtube"],link[href*="ytimg"],link[href*="googlevideo"]',
      ),
    ).toBeNull();
    const button = section.querySelector('button[type="button"]');
    expect(button.getAttribute("aria-label")).toMatch(
      /^Play [^!\u2013\u2014]+$/,
    );
    expect(button.querySelector("svg")).toBeTruthy();
    expect(button.querySelector("img").attributes).toMatchObject({
      src: poster,
      width: "540",
      height: "960",
      loading: "lazy",
      alt: "",
    });
  });

  it("describes the recorded sample PO walkthrough with the visible transcript", () => {
    const video = JSON.parse(
      section.querySelector('script[type="application/ld+json"]').textContent,
    );
    const summary = section
      .querySelectorAll("p")
      .map((p: Element) => p.textContent)
      .join(" ");
    expect(summary).toContain(
      "StockLabel queues one Code 128B label for each unit received.",
    );
    expect(summary).toContain(
      "Print at actual size, then scan one label to check it.",
    );
    expect(section.querySelector("h2").textContent).toBe(
      "Did everything on this purchase order arrive?",
    );
    expect(JSON.stringify(video)).not.toMatch(/[!\u2013\u2014]/);
    expect(video).toEqual({
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: section.querySelector("h2").textContent,
      description: summary,
      thumbnailUrl: "https://stocklabel.aiotfy.com" + poster,
      uploadDate: "2026-12-27",
      duration: "PT37S",
      embedUrl: "https://www.youtube-nocookie.com/embed/ZCj8IJpdX7o",
    });
  });
}
