"use client";

import { useState, type ReactElement } from "react";

import { useRefine, type Refinement } from "@/components/plan/useRefine";
import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/Field";
import { UndoIcon } from "@/components/ui/Icons";
import { CARD_PADDED, SECTION_HEADING } from "@/components/ui/styles";
import { LIMITS } from "@/lib/constants";
import type { StoredWorkspace } from "@/lib/schema/workspace";
import { refineSuggestions } from "@/lib/suggestions";
import type { WorkspaceAction } from "@/lib/workspace";

type RefinePanelProps = { workspace: StoredWorkspace; dispatch: (action: WorkspaceAction) => void };

const Suggestions = ({
  workspace,
  refine,
}: {
  workspace: StoredWorkspace;
  refine: Refinement;
}): ReactElement => (
  <fieldset className="flex flex-col gap-2">
    <legend className="mb-1 text-sm text-ink-muted">Or try one of these</legend>
    {refineSuggestions(workspace).map((suggestion) => (
      <Button
        key={suggestion}
        variant="secondary"
        className="justify-start text-left font-normal"
        aria-disabled={refine.pending.busy}
        onClick={() => {
          if (!refine.pending.busy) {
            void refine.send(suggestion);
          }
        }}
      >
        {suggestion}
      </Button>
    ))}
  </fieldset>
);

/** "What if" follow-ups that rewrite the plan, with one-step undo. */
export const RefinePanel = ({ workspace, dispatch }: RefinePanelProps): ReactElement => {
  const [instruction, setInstruction] = useState("");
  const refine = useRefine(workspace, dispatch);
  const { pending } = refine;
  return (
    <section aria-labelledby="refine-title" className={`${CARD_PADDED} flex flex-col gap-4`}>
      <h2 id="refine-title" className={SECTION_HEADING}>
        Ask a what-if
      </h2>
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void refine.send(instruction).then((applied) => {
            if (applied) {
              setInstruction("");
            }
          });
        }}
      >
        <TextAreaField
          id="refine-instruction"
          label="What changed, or what should the plan do differently?"
          maxLength={LIMITS.longText}
          value={instruction}
          onChange={(event) => {
            setInstruction(event.target.value);
          }}
          {...(refine.error === "" ? {} : { error: refine.error })}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" busy={pending.busy} busyLabel="Updating…">
            Update plan
          </Button>
          {pending.busy ? (
            <Button variant="ghost" onClick={pending.cancel}>
              Cancel
            </Button>
          ) : null}
          {workspace.previous !== null && !pending.busy ? (
            <Button variant="secondary" onClick={refine.undo}>
              <UndoIcon className="size-4" /> Undo last update
            </Button>
          ) : null}
        </div>
      </form>
      <Suggestions workspace={workspace} refine={refine} />
      <p role="status" aria-live="polite" className="text-sm text-ink-muted">
        {pending.statusText || refine.notice}
      </p>
    </section>
  );
};
