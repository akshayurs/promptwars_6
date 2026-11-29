import { config } from "zod";

describe("lib/zod jitless configuration", () => {
  beforeEach(() => {
    vi.resetModules();
    config({ jitless: false });
  });

  afterEach(() => {
    config({ jitless: false });
  });

  it("turns off Zod's compiled parsers in the browser so the nonce CSP is not violated", async () => {
    expect(window).toBeDefined();
    await import("@/lib/zod");
    expect(config().jitless).toBe(true);
  });

  it("keeps the faster compiled parsers on the server, where there is no window", async () => {
    vi.stubGlobal("window", undefined);
    await import("@/lib/zod");
    expect(config().jitless).toBe(false);
  });
});
