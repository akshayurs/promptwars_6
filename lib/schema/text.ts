import { z } from "zod";

import "@/lib/zod";
import { sanitizeText } from "@/lib/sanitize";

/** Single-line user text: control and invisible characters removed, trimmed, length-checked. */
export const userText = (max: number, min = 1): z.ZodType<string> =>
  z
    .string()
    .transform((value) => sanitizeText(value, { multiline: false }).trim())
    .pipe(z.string().min(min).max(max));

/** Multi-line user text with the same cleaning; may be empty. */
export const userNotes = (max: number): z.ZodType<string> =>
  z
    .string()
    .transform((value) => sanitizeText(value, { multiline: true }).trim())
    .pipe(z.string().max(max));
