import type { ReactElement, ReactNode } from "react";

import { CARD_PADDED, SECTION_HEADING } from "@/components/ui/styles";

/** One titled methodology section, linkable by its id. */
export const Section = ({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}): ReactElement => (
  <section
    id={id}
    aria-labelledby={`${id}-title`}
    className={`${CARD_PADDED} flex flex-col gap-3 leading-relaxed`}
  >
    <h2 id={`${id}-title`} className={SECTION_HEADING}>
      {title}
    </h2>
    {children}
  </section>
);

type TableProps = {
  caption: string;
  headers: readonly string[];
  rows: ReadonlyArray<readonly string[]>;
};

/** A small data table with a visible caption and column headers. */
export const DataTable = ({ caption, headers, rows }: TableProps): ReactElement => (
  <div className="overflow-x-auto">
    <table className="w-full text-left text-sm">
      <caption className="mb-2 text-left font-medium">{caption}</caption>
      <thead>
        <tr>
          {headers.map((header) => (
            <th key={header} scope="col" className="pr-4 pb-1">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.join("|")} className="border-t border-line align-top">
            {row.map((cell, index) => (
              <td key={`${String(index)}-${cell}`} className="py-1 pr-4">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
