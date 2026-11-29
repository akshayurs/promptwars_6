"use client";

import {
  createContext,
  use,
  useEffect,
  useRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";

// Pathname of the document the browser loaded (direct visit or reload), if the browser reports it.
const landingPath = (): string | null => {
  const [entry] = performance.getEntriesByType("navigation");
  return entry ? new URL(entry.name).pathname : null;
};

const NavigationContext = createContext<RefObject<boolean> | null>(null);

/**
 * Remembers, for this page load only, whether the user has moved between routes in the app. It
 * lives in the root layout, which stays mounted across client navigations and resets on reload.
 */
export const NavigationMemory = ({ children }: { children: ReactNode }): ReactElement => {
  const navigated = useRef(false);
  return <NavigationContext value={navigated}>{children}</NavigationContext>;
};

/**
 * Moves focus to the page heading once on mount after a client-side route change, so the new
 * page is announced. On the route the browser loaded directly focus stays at the document start,
 * keeping the skip link the first Tab stop.
 */
export const useHeadingFocus = (): RefObject<HTMLHeadingElement | null> => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const memory = use(NavigationContext);
  useEffect(() => {
    const leftLandingPage = window.location.pathname !== landingPath();
    if (memory !== null) {
      memory.current ||= leftLandingPage;
    }
    if (memory?.current ?? leftLandingPage) {
      headingRef.current?.focus();
    }
  }, [memory]);
  return headingRef;
};
