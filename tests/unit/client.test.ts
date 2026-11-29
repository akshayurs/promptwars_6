import { afterEach, describe, expect, it, vi } from "vitest";

import { requestAir, requestPlaces, requestPlan, requestRefinement } from "@/lib/client";

import { makeAir, makeIntake, makePlan, makeResponse, PLACE } from "../fixtures";

const respond = (body: unknown, status = 200): void => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));
};
const signal = (): AbortSignal => new AbortController().signal;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("API client", () => {
  it("posts JSON and returns validated bodies", async () => {
    respond({ places: [PLACE] });
    await expect(requestPlaces("Delhi", signal())).resolves.toEqual({ ok: true, value: [PLACE] });
    const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
    expect(url).toBe("/api/places");
    expect(init).toMatchObject({ method: "POST", body: JSON.stringify({ query: "Delhi" }) });

    respond(makeAir());
    expect((await requestAir(PLACE, signal())).ok).toBe(true);
    respond(makeResponse());
    expect((await requestPlan({ intake: makeIntake() }, signal())).ok).toBe(true);
    respond(makeResponse());
    expect(
      (
        await requestRefinement(
          { intake: makeIntake(), plan: makePlan(), instruction: "x" },
          signal(),
        )
      ).ok,
    ).toBe(true);
  });

  it("returns the server's message and field issues", async () => {
    respond(
      { error: "Some fields need attention.", issues: [{ path: "query", message: "Too short" }] },
      400,
    );
    await expect(requestPlaces("D", signal())).resolves.toEqual({
      ok: false,
      message: "Some fields need attention.",
      issues: { query: "Too short" },
    });
    respond({ error: "Busy" }, 503);
    await expect(requestAir(PLACE, signal())).resolves.toEqual({
      ok: false,
      message: "Busy",
      issues: {},
    });
  });

  it("handles unreadable errors, unexpected bodies and network failures", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>", { status: 502 })));
    expect(await requestAir(PLACE, signal())).toMatchObject({
      ok: false,
      message: "The request could not be completed.",
    });
    respond({ unexpected: true });
    expect(await requestAir(PLACE, signal())).toMatchObject({
      ok: false,
      message: "Unexpected response from the server.",
    });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    expect(await requestAir(PLACE, signal())).toMatchObject({
      message: "Network error. Check your connection.",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(Object.assign(new Error("x"), { name: "AbortError" })),
    );
    expect(await requestAir(PLACE, signal())).toMatchObject({
      message: "The request was cancelled.",
    });
  });
});
