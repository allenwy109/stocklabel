import { routes, type Route } from "@/lib/site";
import { guideRoutes, type Step, type FAQ } from "@/lib/geo-data";
import { HowTo, PageTitle, Questions } from "./JsonLd";
import { ScrollTable } from "./ScrollTable";

const wave2GuideRoutes: Route[] = [
  "/receiving-variance-report-resume-session/",
  "/per-sku-label-safety-cap/",
];

export function GuideLinks({ current }: { current: Route }) {
  const paths: Route[] =
    current === "/"
      ? guideRoutes
      : [
          "/",
          "/csv-template/",
          "/po-receiving-variance-checklist/",
          "/thermal-and-avery-label-sizes/",
          ...guideRoutes,
          ...wave2GuideRoutes,
        ];
  return (
    <section>
      <h2>Receiving and barcode guides</h2>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {paths
          .filter((path) => path !== current)
          .map((path) => (
            <a className="py-2" key={path} href={path}>
              {routes[path]}
            </a>
          ))}
      </div>
    </section>
  );
}

type GuideProps = {
  path: Route;
  title: string;
  answer: string;
  heading: string;
  columns: string[];
  rows: string[][];
  checklist: string;
  steps: Step[];
  faq: FAQ[];
  children?: React.ReactNode;
};

export function Guide({
  path,
  title,
  answer,
  heading,
  columns,
  rows,
  checklist,
  steps,
  faq,
  children,
}: GuideProps) {
  return (
    <article>
      <PageTitle path={path} title={title} />
      <p>{answer}</p>
      <h2>{heading}</h2>
      <ScrollTable>
        <table className="bg-white" aria-label={heading}>
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col} scope="col">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, i) => (
                  <td key={columns[i]} className="first:font-semibold">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollTable>
      {children}
      <HowTo name={checklist} steps={steps} />
      <Questions faq={faq} />
      <GuideLinks current={path} />
    </article>
  );
}
