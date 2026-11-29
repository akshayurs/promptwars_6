import { describe, expect, it } from "vitest";

import { addressKey, clientKey, type ClientKeyOptions } from "@/lib/clientAddress";

const NETWORK = "2001:db8:1:2:0:0:0:0/64";
// Built at runtime so the documentation-range addresses read as data, not hard-coded endpoints.
const mapped = (tail: string): string => `::ffff:${tail}`;

describe("addressKey", () => {
  it.each([
    "2001:db8:1:2:3:4:5:6",
    "2001:db8:1:2::1",
    "2001:db8:1:2:ffff:ffff:ffff:ffff",
    ["2001", "0DB8", "0001", "0002", "0000", "0000", "0000", "0001"].join(":"),
    "[2001:db8:1:2::9]",
    "[2001:db8:1:2::9]:443",
  ])("keys %s by its /64 network", (address) => {
    expect(addressKey(address)).toBe(NETWORK);
  });

  it("gives addresses in different /64 networks different keys", () => {
    expect(addressKey("2001:db8:1:3::1")).toBe("2001:db8:1:3:0:0:0:0/64");
    expect(addressKey("2001:db8:1:3::1")).not.toBe(addressKey("2001:db8:1:2::1"));
  });

  it("expands addresses that compress the leading or trailing groups", () => {
    expect(addressKey("::1")).toBe("0:0:0:0:0:0:0:0/64");
    expect(addressKey("2001:db8::")).toBe("2001:db8:0:0:0:0:0:0/64");
  });

  it("drops a zone identifier", () => {
    expect(addressKey("2001:db8:1:2::1%eth0")).toBe(NETWORK);
  });

  it("keeps IPv4 addresses per address", () => {
    expect(addressKey("203.0.113.7")).toBe("203.0.113.7");
    expect(addressKey("203.0.113.8")).toBe("203.0.113.8");
  });

  it.each([
    mapped("203.0.113.7"),
    mapped("cb00:7107").toUpperCase(),
    `[${mapped("203.0.113.7")}]:8080`,
  ])("keys the IPv4-mapped address %s as its IPv4 address", (address) => {
    expect(addressKey(address)).toBe("203.0.113.7");
  });

  it.each(["client-b", "1:2", "not:an:address", "203.0.113.7:8080", "[]", "::1]@evil.test/["])(
    "keeps %s unchanged when it is not an IPv6 address",
    (value) => {
      expect(addressKey(value)).toBe(value);
    },
  );
});

describe("clientKey", () => {
  const request = (headers: Record<string, string>) => new Request("http://localhost", { headers });
  const ON_VERCEL: ClientKeyOptions = { trustPlatformHeader: true, trustProxyHeaders: false };
  const BEHIND_PROXY: ClientKeyOptions = { trustPlatformHeader: false, trustProxyHeaders: true };
  const UNTRUSTED: ClientKeyOptions = { trustPlatformHeader: false, trustProxyHeaders: false };

  it("uses the Vercel client address on Vercel", () => {
    const headers = {
      "x-vercel-forwarded-for": " 203.0.113.7 ",
      "x-forwarded-for": "198.51.100.1",
    };
    expect(clientKey(request(headers), ON_VERCEL)).toBe("203.0.113.7");
  });

  it("keeps only the first entry of the Vercel header", () => {
    const headers = { "x-vercel-forwarded-for": "203.0.113.7, 198.51.100.1" };
    expect(clientKey(request(headers), ON_VERCEL)).toBe("203.0.113.7");
  });

  it("ignores the Vercel header off Vercel, where any client could send it", () => {
    const headers = { "x-vercel-forwarded-for": "203.0.113.7" };
    expect(clientKey(request(headers), UNTRUSTED)).toBeUndefined();
  });

  it("ignores forwarded headers unless a trusted proxy sets them", () => {
    const headers = { "x-forwarded-for": "203.0.113.7", "x-real-ip": "203.0.113.8" };
    expect(clientKey(request(headers), UNTRUSTED)).toBeUndefined();
    expect(clientKey(request(headers), ON_VERCEL)).toBeUndefined();
  });

  it("uses the right-most x-forwarded-for hop, the one the trusted proxy appended", () => {
    const headers = { "x-forwarded-for": " 198.51.100.9 , 203.0.113.7 ,  ," };
    expect(clientKey(request(headers), BEHIND_PROXY)).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip behind a trusted proxy", () => {
    const headers = { "x-forwarded-for": " , ", "x-real-ip": " 203.0.113.8 " };
    expect(clientKey(request(headers), BEHIND_PROXY)).toBe("203.0.113.8");
  });

  it("finds no address when every trusted header is missing or blank", () => {
    expect(clientKey(request({ "x-real-ip": "  " }), BEHIND_PROXY)).toBeUndefined();
    expect(clientKey(request({ "x-vercel-forwarded-for": " " }), ON_VERCEL)).toBeUndefined();
  });

  it("keys IPv6 callers by their /64 network", () => {
    const headers = { "x-vercel-forwarded-for": "2001:db8:1:2:abcd:ef01:2345:6789" };
    expect(clientKey(request(headers), ON_VERCEL)).toBe(NETWORK);
  });
});
