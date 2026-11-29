"use client";

import type { ReactElement, ReactNode } from "react";

import { PAGE_TITLE } from "@/components/ui/styles";
import { useHeadingFocus } from "@/components/useHeadingFocus";

/** The page's h1, focused after an in-app navigation so the new page is announced. */
export const PageHeading = ({ children }: { children: ReactNode }): ReactElement => {
  const headingRef = useHeadingFocus();
  return (
    <h1 ref={headingRef} tabIndex={-1} className={PAGE_TITLE}>
      {children}
    </h1>
  );
};
