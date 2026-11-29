import "server-only";

import { methodNotAllowed } from "./responses";

// Every API route serves POST only; route files re-export these for the other methods.
export const GET = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
