"use client";

import { memo, useEffect, useId, useRef, useState, type ReactElement, type RefObject } from "react";

import { useRefine, type Refinement } from "@/components/plan/useRefine";
import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/Field";
import { UndoIcon } from "@/components/ui/Icons";
import { CARD_PADDED, SECTION_HEADING } from "@/components/ui/styles";
import type { AirSummary } from "@/lib/air/describe";
import { LIMITS } from "@/lib/constants";
import type { Intake } from "@/lib/schema/intake";
import type { Plan } from "@/lib/schema/plan";
import { refineSuggestions } from "@/lib/suggestions";
import type { WorkspaceAction } from "@/lib/workspace";

type RefinePanelProps = {
  intake: Intake;
  plan: Plan;
  canUndo: boolean;
  summary: AirSummary;
  dispatch: (action: WorkspaceAction) => void;
};

const Suggestions = ({
  suggestions,
  refine,
}: {
  suggestions: readonly string[];
  refine: Refinement;
}): ReactElement => (
  <fieldset className="flex flex-col gap-2">
    <legend className="mb-1 text-sm text-ink-muted">Or try one of these</legend>
    {suggestions.map((suggestion) => (
      <Button
        key={suggestion}
        variant="secondary"
        align="start"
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

type ActionsProps = {
  refine: Refinement;
  canUndo: boolean;
  submitRef: RefObject<HTMLButtonElement | null>;
};

// Cancel and Undo disappear once used, so focus moves to "Update plan" instead of being lost.
const Actions = ({ refine, canUndo, submitRef }: ActionsProps): ReactElement => {
  const { pending } = refine;
  const thenFocusSubmit = (action: () => void) => () => {
    action();
    submitRef.current?.focus();
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Button ref={submitRef} type="submit" busy={pending.busy} busyLabel="Updating…">
        Update plan
      </Button>
      {pending.busy ? (
        <Button variant="ghost" onClick={thenFocusSubmit(pending.cancel)}>
          Cancel
        </Button>
      ) : null}
      {canUndo && !pending.busy ? (
        <Button variant="secondary" onClick={thenFocusSubmit(refine.undo)}>
          <UndoIcon className="size-4" /> Undo last update
        </Button>
      ) : null}
    </div>
  );
};

// A failed send moves focus to the field, whose error is then read out with its label.
const useFocusOnFailure = (failures: number): RefObject<HTMLTextAreaElement | null> => {
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (failures > 0) {
      fieldRef.current?.focus();
    }
  }, [failures]);
  return fieldRef;
};

/** "What if" follow-ups that rewrite the plan, with one-step undo. */
export const RefinePanel = memo(function RefinePanel({
  intake,
  plan,
  canUndo,
  summary,
  dispatch,
}: RefinePanelProps): ReactElement {
  const id = useId();
  const [instruction, setInstruction] = useState("");
  const submitRef = useRef<HTMLButtonElement>(null);
  const refine = useRefine({ intake, plan }, dispatch);
  const fieldRef = useFocusOnFailure(refine.failures);
  return (
    <section aria-labelledby={`${id}-title`} className={`${CARD_PADDED} flex flex-col gap-4`}>
      <h2 id={`${id}-title`} className={SECTION_HEADING}>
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
          ref={fieldRef}
          id={`${id}-instruction`}
          label="What changed, or what should the plan do differently?"
          maxLength={LIMITS.longText}
          value={instruction}
          onChange={(event) => {
            setInstruction(event.target.value);
          }}
          {...(refine.error === "" ? {} : { error: refine.error })}
        />
        <Actions refine={refine} canUndo={canUndo} submitRef={submitRef} />
      </form>
      <Suggestions suggestions={refineSuggestions(intake, summary)} refine={refine} />
      <p role="status" aria-live="polite" className="text-sm text-ink-muted">
        {refine.pending.statusText || refine.notice}
      </p>
    </section>
  );
});
