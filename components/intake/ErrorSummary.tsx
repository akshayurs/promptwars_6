import { useId, type ReactElement, type Ref } from "react";

import { fieldId, type FieldIssues } from "@/lib/intakeForm";

import { labelForPath } from "./fieldLabels";

type ErrorSummaryProps = { errors: FieldIssues; message: string; ref?: Ref<HTMLDivElement> };

/** GOV.UK-style error summary: focusable, announced, each issue links to its named field. */
export const ErrorSummary = ({ errors, message, ref }: ErrorSummaryProps): ReactElement | null => {
  const titleId = useId();
  const entries = Object.entries(errors);
  if (entries.length === 0 && message === "") {
    return null;
  }
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      aria-labelledby={titleId}
      className="rounded-xl border border-danger/40 bg-danger-soft p-4 text-danger focus:outline-2"
    >
      <h2 id={titleId} className="font-semibold">
        {message === "" ? "Please fix the following" : message}
      </h2>
      {entries.length > 0 ? (
        <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm">
          {entries.map(([path, issue]) => {
            const label = labelForPath(path);
            // Only issues on a field the form shows get a link; others would point nowhere.
            return (
              <li key={path}>
                {label === null ? (
                  issue
                ) : (
                  <a
                    href={`#${fieldId(path)}`}
                    className="inline-flex min-h-6 items-center underline underline-offset-2"
                  >
                    {label}: {issue}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
};
