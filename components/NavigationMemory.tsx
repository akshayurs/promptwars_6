"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useRef,
  type ReactElement,
  type ReactNode,
} from "react";

/** How the visitor reached the page now mounting. */
type Arrival = { navigated: boolean; traversed: boolean };

/** Records a page mount and says whether this load has seen an in-app route change, and whether
 * the latest one was back/forward. */
export type RecordArrival = (leftLandingPage: boolean) => Arrival;

export const NavigationContext = createContext<RecordArrival | null>(null);

/**
 * Remembers, for this page load only, whether the user has moved between routes in the app and
 * whether the latest move was back/forward. It lives in the root layout, which stays mounted
 * across client navigations and resets on reload.
 */
export const NavigationMemory = ({ children }: { children: ReactNode }): ReactElement => {
  const navigated = useRef(false);
  const traversed = useRef(false);
  useEffect(() => {
    const onPopState = (): void => {
      traversed.current = true;
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, []);
  const record = useCallback<RecordArrival>((leftLandingPage) => {
    navigated.current ||= leftLandingPage;
    const arrival = { navigated: navigated.current, traversed: traversed.current };
    traversed.current = false;
    return arrival;
  }, []);
  return <NavigationContext value={record}>{children}</NavigationContext>;
};
