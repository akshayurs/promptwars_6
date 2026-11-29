"use client";

import { useEffect, useState } from "react";

// Ages are shown in whole minutes, so a minute tick is enough; only used here.
const TICK_MS = 60_000;

/** The current time in milliseconds, re-read every minute so "12 min ago" labels stay true. */
export const useNow = (): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
};
