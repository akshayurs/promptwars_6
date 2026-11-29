import { API } from "@/lib/constants";

const GROUPS = 8;
const GROUP_BITS = 16;
const GROUP_MASK = 0xffff;
const BYTE_BITS = 8;
const BYTE_MASK = 0xff;
const IPV4_MAPPED_PREFIX: readonly number[] = [0, 0, 0, 0, 0, GROUP_MASK];
const IPV6_CHARACTERS = /^[\da-f:.]+$/iu;
// "[2001:db8::1]:443" and "fe80::1%eth0" carry a port or zone that is not part of the address.
const BRACKETED = /^\[([^\]]+)\](?::\d+)?$/u;

// The WHATWG URL parser validates an IPv6 literal and serialises it in compressed hex form.
const canonicalIpv6 = (address: string): string | undefined =>
  IPV6_CHARACTERS.test(address)
    ? URL.parse(`http://[${address}]/`)?.hostname.slice(1, -1)
    : undefined;

const parseGroups = (part: string): number[] =>
  part === "" ? [] : part.split(":").map((group) => Number.parseInt(group, 16));

const expandIpv6 = (canonical: string): number[] => {
  const gap = canonical.indexOf("::");
  if (gap === -1) {
    return parseGroups(canonical);
  }
  const left = parseGroups(canonical.slice(0, gap));
  const right = parseGroups(canonical.slice(gap + 2));
  return [...left, ...Array<number>(GROUPS - left.length - right.length).fill(0), ...right];
};

const isIpv4Mapped = (groups: readonly number[]): boolean =>
  IPV4_MAPPED_PREFIX.every((group, index) => groups[index] === group);

const ipv4FromGroups = (groups: readonly number[]): string =>
  groups
    .slice(-2)
    .flatMap((group) => [group >> BYTE_BITS, group & BYTE_MASK])
    .join(".");

const maskGroup = (group: number, index: number): number => {
  const kept = Math.min(Math.max(API.ipv6KeyPrefixBits - index * GROUP_BITS, 0), GROUP_BITS);
  return group & (GROUP_MASK << (GROUP_BITS - kept)) & GROUP_MASK;
};

const ipv6Key = (groups: readonly number[]): string => {
  if (isIpv4Mapped(groups)) {
    return ipv4FromGroups(groups);
  }
  const prefix = groups.map(maskGroup).map((group) => group.toString(16));
  return `${prefix.join(":")}/${String(API.ipv6KeyPrefixBits)}`;
};

/**
 * Rate-limit key for a client address. One IPv6 host controls a whole /64, so IPv6 addresses are
 * keyed by that prefix. IPv4-mapped IPv6 is keyed as its IPv4 address; IPv4 and anything that is
 * not an IPv6 address stay as given.
 * @internal Exported for focused tests; the app reaches it through `clientKey`.
 */
export const addressKey = (address: string): string => {
  const unwrapped = (BRACKETED.exec(address)?.[1] ?? address).split("%", 1).join("");
  const canonical = unwrapped.includes(":") ? canonicalIpv6(unwrapped) : undefined;
  return canonical === undefined ? address : ipv6Key(expandIpv6(canonical));
};

/** Trimmed header value, or undefined when it is missing or blank. */
export const nonEmpty = (value: string | null | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed === undefined || trimmed.length === 0 ? undefined : trimmed;
};

/** The right-most non-empty hop of a comma-separated forwarding header. */
export const lastForwardedHop = (header: string | null): string | undefined =>
  header
    ?.split(",")
    .map((hop) => hop.trim())
    .filter((hop) => hop.length > 0)
    .at(-1);

export type ClientKeyOptions = {
  /** Running on Vercel, whose edge overwrites x-vercel-forwarded-for on every request. */
  trustPlatformHeader: boolean;
  /** Behind a proxy that sets x-forwarded-for / x-real-ip (TRUST_PROXY_HEADERS=true). */
  trustProxyHeaders: boolean;
};

const proxiedAddress = (headers: Headers): string | undefined =>
  lastForwardedHop(headers.get("x-forwarded-for")) ?? nonEmpty(headers.get("x-real-ip"));

/**
 * Rate-limit key for the caller, or undefined when no trustworthy address is available. Only
 * headers set by infrastructure we trust count: otherwise a client could rotate them to get a
 * fresh bucket on every request.
 */
export const clientKey = (
  request: Request,
  { trustPlatformHeader, trustProxyHeaders }: ClientKeyOptions,
): string | undefined => {
  const platform = trustPlatformHeader
    ? nonEmpty(request.headers.get("x-vercel-forwarded-for")?.split(",", 1).join(""))
    : undefined;
  const address = platform ?? (trustProxyHeaders ? proxiedAddress(request.headers) : undefined);
  return address === undefined ? undefined : addressKey(address);
};
