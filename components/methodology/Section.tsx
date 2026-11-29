import type { ReactElement, ReactNode } from "react";

import { CARD_PADDED, SECTION_HEADING } from "@/components/ui/styles";

/** One titled methodology section, linkable by its id and focusable when a link lands on it. */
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
    tabIndex={-1}
    className={`${CARD_PADDED} flex scroll-mt-24 flex-col gap-3 leading-relaxed focus:outline-none`}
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

/**
 * A small data table with a visible caption, column headers and the first column as row headers.
 * Cells wrap (long source names included), so the table never needs a scroll box at any width.
 */
export const DataTable = ({ caption, headers, rows }: TableProps): ReactElement => (
  <table className="w-full table-fixed text-left text-sm wrap-anywhere">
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
          {row.map((cell, index) =>
            index === 0 ? (
              <th key={`${String(index)}-${cell}`} scope="row" className="py-1 pr-4 font-medium">
                {cell}
              </th>
            ) : (
              <td key={`${String(index)}-${cell}`} className="py-1 pr-4">
                {cell}
              </td>
            ),
          )}
        </tr>
      ))}
    </tbody>
  </table>
);
