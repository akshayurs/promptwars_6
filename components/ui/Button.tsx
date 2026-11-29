"use client";

import type { ComponentPropsWithRef, MouseEvent, ReactElement } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

type Align = "center" | "start";

export type ButtonProps = ComponentPropsWithRef<"button"> & {
  variant?: Variant;
  busy?: boolean;
  busyLabel?: string;
  /** "start" for full-width, left-aligned choices such as suggestion lists. */
  align?: Align;
};

// Alignment and weight live in ALIGNS, never in BASE, so the two never compete in the class list.
const ALIGNS: Record<Align, string> = {
  center: "justify-center text-center font-semibold",
  start: "justify-start text-left font-normal",
};

const BASE =
  "inline-flex min-h-11 items-center gap-2 rounded-lg px-4 py-2 text-sm transition-[color,background-color,border-color,box-shadow,transform] duration-150 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55 disabled:active:translate-y-0 aria-disabled:cursor-not-allowed aria-disabled:active:translate-y-0 forced-colors:border";

// Only genuinely unavailable buttons are dimmed; a busy button keeps its progress label readable.
const DIMMED = "aria-disabled:opacity-55";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-brand text-on-brand shadow-sm hover:bg-brand-strong aria-disabled:hover:bg-brand disabled:hover:bg-brand",
  secondary:
    "border border-control bg-surface-raised text-ink shadow-xs hover:border-ink-muted hover:bg-surface-muted",
  ghost: "text-ink hover:bg-surface-muted",
  danger: "border border-danger bg-surface-raised text-danger hover:bg-danger-soft",
};

const Spinner = (): ReactElement => (
  <span
    aria-hidden="true"
    className="size-4 animate-spin rounded-full motion-reduce:animate-none border-2 border-current border-r-transparent"
  />
);

// Busy buttons stay focusable (aria-disabled) so keyboard focus is not dropped mid-request.
// Caller props are spread first so they can never override the busy state.
export const Button = ({
  variant = "primary",
  busy = false,
  busyLabel = "Working…",
  align = "center",
  children,
  className = "",
  type = "button",
  onClick,
  "aria-disabled": ariaDisabled,
  ...rest
}: ButtonProps): ReactElement => (
  <button
    {...rest}
    type={type}
    aria-busy={busy || undefined}
    aria-disabled={busy || ariaDisabled}
    className={`${BASE} ${busy ? "" : DIMMED} ${ALIGNS[align]} ${VARIANTS[variant]} ${className}`}
    onClick={(event: MouseEvent<HTMLButtonElement>) => {
      if (busy) {
        event.preventDefault();
        return;
      }
      onClick?.(event);
    }}
  >
    {busy ? (
      <>
        <Spinner />
        {busyLabel}
      </>
    ) : (
      children
    )}
  </button>
);
