"use client";

import { Play } from "lucide-react";
import { useState } from "react";
import { base } from "@/lib/site";
import { JsonLd } from "./JsonLd";

const poster = "/yt-walkthrough-poster.webp";
const summary = [
  "Open StockLabel and load the warehouse sample PO. Each line shows the ordered count, the received count, and a status. Short, Over, and Zero Received stand out, so you can check those lines first.",
  "StockLabel queues one Code 128B label for each unit received. Pick a label size: two by one inch thermal, four by six inch thermal, or US Letter thirty up.",
  "Download the labels PDF and the variance report. Print at actual size, then scan one label to check it. The tool is at stocklabel.aiotfy.com.",
];
const video = {
  "@type": "VideoObject",
  name: "Did everything on this purchase order arrive?",
  description: summary.join(" "),
  thumbnailUrl: base + poster,
  uploadDate: "2026-12-27",
  duration: "PT37S",
  embedUrl: "https://www.youtube-nocookie.com/embed/ZCj8IJpdX7o",
};

export default function Walkthrough() {
  const [playing, setPlaying] = useState(false);
  return (
    <section className="walkthrough">
      <div className="max-w-prose">
        <span className="font-semibold text-cyan-700">
          Video walkthrough · 37 seconds
        </span>
        <h2>{video.name}</h2>
        {summary.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      {playing ? (
        <iframe
          className="walkthrough-player"
          src={video.embedUrl + "?autoplay=1&rel=0"}
          title={video.name}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <button
          className="walkthrough-player"
          type="button"
          aria-label="Play the StockLabel purchase order walkthrough on YouTube"
          onClick={() => setPlaying(true)}
        >
          <img src={poster} width={540} height={960} loading="lazy" alt="" />
          <Play aria-hidden="true" fill="currentColor" />
        </button>
      )}
      <JsonLd data={video} />
    </section>
  );
}
