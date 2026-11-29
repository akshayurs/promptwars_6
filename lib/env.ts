import "server-only";

import { z } from "zod";

import { API, LIMITS } from "@/lib/constants";

const EnvSchema = z.object({
  GEMINI_API_KEY: z.string().trim().min(1, "GEMINI_API_KEY is required"),
});

export type Env = z.infer<typeof EnvSchema>;

/** Validates the server environment, failing fast without echoing any value. */
export const readEnv = (source: Record<string, string | undefined> = process.env): Env => {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error("Missing configuration: set the GEMINI_API_KEY environment variable.");
  }
  return parsed.data;
};

// An empty variable (FOO=) means "not set", so the default applies.
const unsetWhenBlank = (value: unknown): unknown =>
  typeof value === "string" && value.trim().length === 0 ? undefined : value;

const optional = <T extends z.ZodType>(schema: T) => z.preprocess(unsetWhenBlank, schema);

const MODEL_ID = /^[a-z0-9][a-z0-9.-]*$/u;

const SettingsSchema = z.object({
  GEMINI_MODEL: optional(
    z.string().trim().max(LIMITS.shortText).regex(MODEL_ID).default(API.geminiModel),
  ),
  TRUST_PROXY_HEADERS: optional(z.enum(["true", "false"]).default("false")),
  DAILY_MODEL_BUDGET: optional(
    z.coerce.number().int().min(0).max(API.maxDailyModelBudget).default(API.dailyModelBudget),
  ),
  VERCEL: z.string().optional(),
});

export type ServerSettings = {
  geminiModel: string;
  /** Trust x-forwarded-for / x-real-ip, which only a proxy in front of the app may set. */
  trustProxyHeaders: boolean;
  /** Trust x-vercel-forwarded-for, which the Vercel edge overwrites on every request. */
  trustPlatformHeader: boolean;
  dailyModelBudget: number;
};

/** Optional non-secret settings with their defaults; a bad value names the variable, never its value. */
export const readSettings = (
  source: Record<string, string | undefined> = process.env,
): ServerSettings => {
  const parsed = SettingsSchema.safeParse(source);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => issue.path.join(".")))];
    throw new Error(`Invalid configuration: check ${names.join(", ")}.`);
  }
  const { GEMINI_MODEL, TRUST_PROXY_HEADERS, DAILY_MODEL_BUDGET, VERCEL } = parsed.data;
  return {
    geminiModel: GEMINI_MODEL,
    trustProxyHeaders: TRUST_PROXY_HEADERS === "true",
    trustPlatformHeader: VERCEL === "1",
    dailyModelBudget: DAILY_MODEL_BUDGET,
  };
};
