import { renderToStaticMarkup } from "react-dom/server";

import RootLayout, { metadata, viewport } from "@/app/layout";
import { THEME_COLORS } from "@/lib/constants";

const { connection } = vi.hoisted(() => ({ connection: vi.fn(() => Promise.resolve()) }));

vi.mock("next/font/google", () => ({ Geist: () => ({ variable: "font-geist" }) }));
vi.mock("next/server", () => ({ connection }));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

describe("root layout", () => {
  it("renders per request with a skip link, landmarks, navigation and the data notice", async () => {
    const html = renderToStaticMarkup(await RootLayout({ children: <p>Page body</p> }));

    expect(connection).toHaveBeenCalledOnce();
    expect(html).toContain('<html lang="en"');
    expect(html).toContain('href="#main"');
    expect(html).toContain('<nav aria-label="Primary"');
    expect(html).toContain('<main id="main"');
    expect(html).toContain("Page body");
    expect(html).toContain("Not medical advice.");
    expect(html).toContain('href="/methodology"');
    expect(html).toContain('href="/accessibility"');
    expect(html).not.toContain("backdrop-blur");
  });

  it("describes the app and themes the browser chrome", () => {
    expect(metadata.applicationName).toBe("ClearAir");
    expect(viewport.themeColor).toEqual([
      { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
      { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
    ]);
  });
});
