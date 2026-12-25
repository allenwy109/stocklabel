import { base, type Route } from "@/lib/site";
import type { FAQ, Step } from "@/lib/geo-data";

export function JsonLd({ data }: { data: Record<string, unknown> }) {
  const json = JSON.stringify({
    "@context": "https://schema.org",
    ...data,
  }).replace(/</g, "\\u003c");
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}

export function PageTitle({ path, title }: { path: Route; title: string }) {
  return (
    <>
      <JsonLd
        data={{
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Home",
              item: base + "/",
            },
            {
              "@type": "ListItem",
              position: 2,
              name: title,
              item: base + path,
            },
          ],
        }}
      />
      <h1>{title}</h1>
    </>
  );
}

function StepText({ text, link }: Step) {
  if (!link) return text;
  const [label, href] = link;
  const [before, after] = text.split(label);
  return (
    <>
      {before}
      <a href={href}>{label}</a>
      {after}
    </>
  );
}

export function HowTo({
  name,
  steps,
  cards = false,
}: {
  name: string;
  steps: Step[];
  cards?: boolean;
}) {
  return (
    <>
      <JsonLd
        data={{
          "@type": "HowTo",
          name,
          step: steps.map(({ name, text }, i) => ({
            "@type": "HowToStep",
            position: i + 1,
            name,
            text,
          })),
        }}
      />
      <h2>{name}</h2>
      {cards ? (
        <div className="grid md:grid-cols-3 gap-4">
          {steps.map((step) => (
            <div className="card" key={step.text}>
              <h3>{step.name}</h3>
              <p>
                <StepText {...step} />
              </p>
            </div>
          ))}
        </div>
      ) : (
        <ol>
          {steps.map((step) => (
            <li key={step.text}>
              <StepText {...step} />
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

export function Questions({ faq }: { faq: FAQ[] }) {
  return (
    <section>
      <JsonLd
        data={{
          "@type": "FAQPage",
          mainEntity: faq.map(([name, text]) => ({
            "@type": "Question",
            name,
            acceptedAnswer: { "@type": "Answer", text },
          })),
        }}
      />
      <h2>Frequently asked questions</h2>
      <dl className="divide-y divide-slate-200">
        {faq.map(([q, a]) => (
          <div className="py-4 max-w-4xl" key={q}>
            <dt className="font-semibold">{q}</dt>
            <dd className="mt-2 text-slate-600">{a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
