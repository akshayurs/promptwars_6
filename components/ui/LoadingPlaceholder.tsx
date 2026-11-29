import type { ReactElement } from "react";

type LoadingPlaceholderProps = { label: string; className: string };

/** Pulsing block that holds a section's space while its data or code loads. */
export const LoadingPlaceholder = ({ label, className }: LoadingPlaceholderProps): ReactElement => (
  <div
    aria-busy="true"
    className={`animate-pulse rounded-2xl bg-surface-muted motion-reduce:animate-none ${className}`}
  >
    <span className="sr-only">Loading {label}…</span>
  </div>
);

const Block = ({ className }: { className: string }): ReactElement => (
  <div
    aria-hidden="true"
    className={`animate-pulse rounded-2xl bg-surface-muted motion-reduce:animate-none ${className}`}
  />
);

/**
 * Stand-in shaped like the plan page (header, air card, tabs beside the tally), so the page does
 * not jump when the saved plan appears.
 */
export const PlanSkeleton = ({ label }: { label: string }): ReactElement => (
  <div aria-busy="true" className="flex flex-col gap-6">
    <span className="sr-only">Loading {label}…</span>
    <Block className="h-32" />
    <Block className="h-[34rem]" />
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Block className="h-[48rem]" />
      <Block className="h-96" />
    </div>
  </div>
);
