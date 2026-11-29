import type { ReactElement } from "react";

import { Alert } from "@/components/ui/Alert";
import { GROUP_LABELS } from "@/lib/labels";
import type { HealthNote } from "@/lib/schema/plan";

/** Guidance for the vulnerable groups present in the household, with urgent-care cues. */
export const HealthGuidance = ({ notes }: { notes: readonly HealthNote[] }): ReactElement => (
  <div className="flex flex-col gap-3">
    <Alert tone="info" live={false}>
      General guidance, not medical advice. If someone has trouble breathing, chest pain, or lips
      turning blue, get emergency care now.
    </Alert>
    {notes.length === 0 ? (
      <p className="text-ink-muted">No extra guidance for this household today.</p>
    ) : (
      <ul className="grid gap-3 sm:grid-cols-2">
        {notes.map((note) => (
          <li key={note.id} className="flex flex-col gap-2 rounded-xl border border-line p-4">
            <h3 className="font-semibold">{GROUP_LABELS[note.group]}</h3>
            <ul className="list-disc pl-5 text-sm">
              {note.advice.map((line, index) => (
                <li key={`${String(index)}-${line}`}>{line}</li>
              ))}
            </ul>
            <h4 className="text-sm font-semibold text-danger">Watch for</h4>
            <ul className="list-disc pl-5 text-sm">
              {note.warningSigns.map((line, index) => (
                <li key={`${String(index)}-${line}`}>{line}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    )}
  </div>
);
