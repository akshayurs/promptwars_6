import { forwardRef, type ReactElement } from "react";

import type { FieldIssues } from "@/lib/client";
import { fieldId } from "@/lib/intakeForm";

type ErrorSummaryProps = { errors: FieldIssues; message: string };

/** GOV.UK-style error summary: focusable, announced, each issue links to its field. */
export const ErrorSummary = forwardRef<HTMLDivElement, ErrorSummaryProps>(function ErrorSummary(
  { errors, message },
  ref,
): ReactElement | null {
  const entries = Object.entries(errors);
  if (entries.length === 0 && message === "") {
    return null;
  }
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      aria-labelledby="error-summary-title"
      className="rounded-xl border border-danger/40 bg-danger-soft p-4 text-danger focus:outline-2"
    >
      <h2 id="error-summary-title" className="font-semibold">
        {message === "" ? "Please fix the following" : message}
      </h2>
      {entries.length > 0 ? (
        <ul className="mt-2 list-disc pl-5 text-sm">
          {entries.map(([path, issue]) => (
            <li key={path}>
              <a href={`#${fieldId(path)}`} className="underline underline-offset-2">
                {issue}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
});
