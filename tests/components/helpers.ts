import { act } from "@testing-library/react";

import { STORAGE_KEY } from "@/lib/constants";
import type { StoredWorkspace } from "@/lib/schema/workspace";
import { workspaceStore } from "@/lib/workspaceStore";

import { makeFreshWorkspace } from "./fixtures";

/** A JSON `Response` as the API routes would return it. */
export const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

/** Replaces whatever the browser store holds with the given workspace (default fixture). */
export const seedWorkspace = (workspace: StoredWorkspace = makeFreshWorkspace()): void => {
  workspaceStore.dispatch({ type: "clear" });
  workspaceStore.dispatch({
    type: "start",
    intake: workspace.intake,
    response: { plan: workspace.plan, air: workspace.air },
  });
  workspace.commitments.forEach((id) => {
    workspaceStore.dispatch({ type: "toggleCommitment", id });
  });
};

/** Clears the store inside act, so a still-mounted component re-renders without act warnings. */
export const resetWorkspace = (): void => {
  act(() => {
    workspaceStore.dispatch({ type: "clear" });
  });
};

export const savedWorkspaceJson = (): string | null => window.localStorage.getItem(STORAGE_KEY);

const urlOf = (input: Parameters<typeof fetch>[0]): string => {
  if (typeof input === "string") {
    return input;
  }
  return input instanceof URL ? input.href : input.url;
};

type FetchHandler = (url: string, init: RequestInit | undefined) => Response | Promise<Response>;

/** Replaces `fetch` with a stub that routes by URL; the network is never reached. */
export const stubFetch = (handler: FetchHandler): ReturnType<typeof vi.fn<typeof fetch>> => {
  const stub = vi.fn<typeof fetch>((input, init) => Promise.resolve(handler(urlOf(input), init)));
  vi.stubGlobal("fetch", stub);
  return stub;
};

/** The parsed JSON body of the n-th (default first) call to a fetch stub. */
export const requestBody = (stub: ReturnType<typeof vi.fn<typeof fetch>>, call = 0): unknown => {
  const init = stub.mock.calls[call]?.[1];
  const body: unknown = JSON.parse(typeof init?.body === "string" ? init.body : "null");
  return body;
};

/** A promise that settles only when the request's signal aborts, like a hung network call. */
export const hangUntilAborted = (init: RequestInit | undefined): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
