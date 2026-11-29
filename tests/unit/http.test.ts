import { describe, expect, it } from "vitest";

import { isCrossSiteRequest, readCapped, readJsonBody } from "@/lib/http";

const post = (body: string, headers: Record<string, string> = {}): Request =>
  new Request("http://localhost/api", {
    method: "POST",
    body,
    headers: { "content-type": "application/json", ...headers },
  });

describe("readJsonBody", () => {
  it("returns 415 for a wrong content type", async () => {
    const request = post("{}", { "content-type": "text/plain" });
    expect(await readJsonBody(request, 100)).toMatchObject({ ok: false, status: 415 });
  });

  it("rejects a media type that only starts with application/json", async () => {
    const request = post("{}", { "content-type": "application/jsonp" });
    expect(await readJsonBody(request, 100)).toEqual({
      ok: false,
      status: 415,
      reason: "unsupported_media_type",
      message: "Content-Type must be application/json",
    });
  });

  it("accepts any of the given media types and names them all when rejecting", async () => {
    const types = ["application/reports+json", "application/csp-report"];
    const report = post("[]", { "content-type": "application/csp-report" });
    expect(await readJsonBody(report, 100, types)).toEqual({ ok: true, value: [] });
    expect(await readJsonBody(post("[]"), 100, types)).toMatchObject({
      status: 415,
      message: "Content-Type must be application/reports+json or application/csp-report",
    });
  });

  it("returns 415 for a missing content type", async () => {
    const request = new Request("http://localhost/api", { method: "POST", body: "{}" });
    request.headers.delete("content-type");
    expect(await readJsonBody(request, 100)).toMatchObject({ ok: false, status: 415 });
  });

  it("accepts a content type with charset and mixed case", async () => {
    const request = post("{}", { "content-type": "Application/JSON; charset=utf-8" });
    expect(await readJsonBody(request, 100)).toEqual({ ok: true, value: {} });
  });

  it("returns 413 for a declared oversize body", async () => {
    const request = post("{}", { "content-length": "101" });
    expect(await readJsonBody(request, 100)).toMatchObject({ ok: false, status: 413 });
  });

  it("accepts a body of exactly the byte limit", async () => {
    const body = JSON.stringify("x".repeat(98));
    expect(new TextEncoder().encode(body)).toHaveLength(100);
    expect(await readJsonBody(post(body), 100)).toEqual({ ok: true, value: "x".repeat(98) });
  });

  it("returns 413 for a body one byte over the limit", async () => {
    expect(await readJsonBody(post(JSON.stringify("x".repeat(99))), 100)).toMatchObject({
      status: 413,
    });
  });

  it("returns 413 for an actual oversize body without a declared length", async () => {
    const request = post(JSON.stringify({ a: "x".repeat(200) }));
    expect(await readJsonBody(request, 100)).toMatchObject({ ok: false, status: 413 });
  });

  it("counts bytes, not characters", async () => {
    const request = post(JSON.stringify("é".repeat(40)));
    expect(await readJsonBody(request, 60)).toMatchObject({ ok: false, status: 413 });
  });

  it("treats a non-numeric content-length as unknown", async () => {
    const request = post('{"a":1}', { "content-length": "abc" });
    expect(await readJsonBody(request, 100)).toEqual({ ok: true, value: { a: 1 } });
  });

  it("stops reading and cancels the stream once the cap is exceeded", async () => {
    let pulls = 0;
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        controller.enqueue(new Uint8Array(40).fill(32));
      },
      cancel() {
        cancelled = true;
      },
    });
    const request = new Request("http://localhost/api", {
      method: "POST",
      body: stream,
      headers: { "content-type": "application/json" },
      duplex: "half",
    } as RequestInit);
    expect(await readJsonBody(request, 100)).toMatchObject({ ok: false, status: 413 });
    expect(cancelled).toBe(true);
    expect(pulls).toBeLessThan(10);
  });

  it("joins multiple chunks within the cap", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('{"a":'));
        controller.enqueue(encoder.encode('"é"}'));
        controller.close();
      },
    });
    const request = new Request("http://localhost/api", {
      method: "POST",
      body: stream,
      headers: { "content-type": "application/json" },
      duplex: "half",
    } as RequestInit);
    expect(await readJsonBody(request, 100)).toEqual({ ok: true, value: { a: "é" } });
  });

  it("returns 400 for invalid UTF-8", async () => {
    const request = new Request("http://localhost/api", {
      method: "POST",
      body: new Uint8Array([0x22, 0xff, 0xfe, 0x22]),
      headers: { "content-type": "application/json" },
    });
    expect(await readJsonBody(request, 100)).toEqual({
      ok: false,
      status: 400,
      reason: "invalid_utf8",
      message: "Request body is not valid UTF-8",
    });
  });

  it("returns 400 for a missing body", async () => {
    const request = new Request("http://localhost/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
    });
    expect(await readJsonBody(request, 100)).toMatchObject({ ok: false, status: 400 });
  });

  it("returns 400 for malformed JSON", async () => {
    expect(await readJsonBody(post("{nope"), 100)).toMatchObject({
      ok: false,
      status: 400,
      reason: "invalid_json",
    });
  });

  it("tags an oversize body with the body_too_large reason", async () => {
    const request = post("{}", { "content-length": "101" });
    expect(await readJsonBody(request, 100)).toMatchObject({ reason: "body_too_large" });
  });

  it("returns the parsed value on success", async () => {
    expect(await readJsonBody(post('{"a":1}'), 100)).toEqual({ ok: true, value: { a: 1 } });
  });
});

describe("readCapped", () => {
  it("reads a missing body as no bytes", async () => {
    expect(await readCapped(null, 10)).toEqual(new Uint8Array());
  });
});

describe("isCrossSiteRequest", () => {
  const withHeaders = (headers: Record<string, string>) =>
    new Request("http://localhost/api", { headers });

  it.each(["same-origin", "none"])("allows Sec-Fetch-Site %s", (site) => {
    expect(isCrossSiteRequest(withHeaders({ "sec-fetch-site": site }))).toBe(false);
  });

  it.each(["same-site", "cross-site"])("rejects Sec-Fetch-Site %s", (site) => {
    expect(isCrossSiteRequest(withHeaders({ "sec-fetch-site": site }))).toBe(true);
  });

  it("leaves requests with neither Sec-Fetch-Site nor Origin to the rate limiter", () => {
    expect(isCrossSiteRequest(withHeaders({}))).toBe(false);
  });

  it.each([
    ["the request URL's origin", { origin: "http://localhost" }],
    ["the Host header", { origin: "http://app.test", host: "app.test" }],
    [
      "the forwarded scheme and host",
      { origin: "https://app.test", "x-forwarded-proto": "https", "x-forwarded-host": "app.test" },
    ],
    [
      "the right-most forwarded values",
      {
        origin: "https://app.test",
        "x-forwarded-proto": "http, HTTPS",
        "x-forwarded-host": "evil.test, app.test",
      },
    ],
    [
      "a default port",
      { origin: "https://app.test", "x-forwarded-proto": "https", host: "app.test:443" },
    ],
    ["an explicit matching port", { origin: "http://localhost:3000", host: "localhost:3000" }],
  ])("accepts an Origin matching %s", (_label, headers) => {
    expect(isCrossSiteRequest(withHeaders(headers))).toBe(false);
  });

  it.each([
    ["another host", { origin: "https://attacker.example" }],
    ["an https Origin for an http request", { origin: "https://localhost" }],
    [
      "an http Origin for an https deployment",
      { origin: "http://app.test", "x-forwarded-proto": "https", "x-forwarded-host": "app.test" },
    ],
    ["another port", { origin: "http://localhost:8080" }],
    ["an opaque Origin", { origin: "null" }],
    ["an Origin that is not a URL", { origin: "app.test" }],
    [
      "a forwarded scheme that is not http or https",
      { origin: "ftp://app.test", "x-forwarded-proto": "ftp", host: "app.test" },
    ],
    [
      "a forwarded host that is not a host",
      { origin: "http://app.test", "x-forwarded-host": "app test" },
    ],
  ])("rejects %s", (_label, headers) => {
    expect(isCrossSiteRequest(withHeaders(headers))).toBe(true);
  });
});
