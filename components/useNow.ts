"use client";

import { useEffect, useState } from "react";

import { MINUTE_MS } from "@/lib/constants";

// Ages are shown in whole minutes, so a minute tick is enough.
const TICK_MS = MINUTE_MS;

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
