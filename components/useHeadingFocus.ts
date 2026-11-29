"use client";

import { use, useEffect, useRef, type RefObject } from "react";

import { NavigationContext } from "@/components/NavigationMemory";

// Pathname of the document the browser loaded (direct visit or reload), if the browser reports it.
const landingPath = (): string | null => {
  const [entry] = performance.getEntriesByType("navigation");
  return entry ? new URL(entry.name).pathname : null;
};

// A link to a section (#emissions) lands there: focus follows it without undoing the scroll.
const focusFragment = (hash: string): boolean => {
  if (hash === "") {
    return false;
  }
  document.getElementById(decodeURIComponent(hash.slice(1)))?.focus({ preventScroll: true });
  return true;
};

/**
 * Moves focus to the page heading once on mount after a client-side route change, so the new
 * page is announced. On the route the browser loaded directly focus stays at the document start,
 * keeping the skip link the first Tab stop; a link to a section focuses that section instead, and
 * back/forward keeps the browser's restored scroll position.
 */
export const useHeadingFocus = (): RefObject<HTMLHeadingElement | null> => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const recordArrival = use(NavigationContext);
  useEffect(() => {
    const leftLandingPage = window.location.pathname !== landingPath();
    const { navigated, traversed } = recordArrival?.(leftLandingPage) ?? {
      navigated: leftLandingPage,
      traversed: false,
    };
    if (navigated && !focusFragment(window.location.hash)) {
      headingRef.current?.focus({ preventScroll: traversed });
    }
  }, [recordArrival]);
  return headingRef;
};
