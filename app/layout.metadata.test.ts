import { describe, it, expect, vi, beforeEach } from "vitest";

const getLocaleMock = vi.fn();

vi.mock("@/src/core/i18n/server", () => ({
  getLocale: () => getLocaleMock(),
}));

vi.mock("next/font/google", () => ({
  Anton: () => ({ variable: "--font-anton" }),
  Space_Mono: () => ({ variable: "--font-space-mono" }),
  Space_Grotesk: () => ({ variable: "--font-space-grotesk" }),
}));

vi.mock("@/src/core/components/layout", () => ({
  Navbar: () => null,
  MobileTabBar: () => null,
  Footer: () => null,
  MobileActionProvider: ({ children }: { children: unknown }) => children,
}));

vi.mock("@/src/core/auth/demo-account", () => ({
  getDemoCredentials: () => null,
}));

vi.mock("@/src/core/components/layout/DemoBar", () => ({ DemoBar: () => null }));
vi.mock("@/src/core/components/layout/HideOnAdmin", () => ({ HideOnAdmin: () => null }));
vi.mock("@/src/core/components/layout/SkipLink", () => ({
  SkipLink: () => null,
  SKIP_TARGET_ID: "main-content",
}));
vi.mock("@/src/core/i18n", () => ({ I18nProvider: ({ children }: { children: unknown }) => children }));
vi.mock("@/src/core/auth/session", () => ({ getViewer: vi.fn() }));
vi.mock("@/src/core/auth/onboarding", () => ({ shouldShowOnboarding: vi.fn() }));
vi.mock("@/src/graphql/provider", () => ({ GraphQLProvider: ({ children }: { children: unknown }) => children }));
vi.mock("@/src/domains/auth/service", () => ({ findProfile: vi.fn() }));
vi.mock("@/src/domains/auth/components", () => ({ OnboardingTour: () => null }));
vi.mock("@/src/domains/expenses/components", () => ({ OutboxSync: () => null }));
vi.mock("@/src/core/components/pwa/PwaProvider", () => ({ PwaProvider: ({ children }: { children: unknown }) => children }));
vi.mock("@/src/domains/events/show-tonight.server", () => ({ loadBandaAction: vi.fn() }));
vi.mock("@/src/domains/notifications/service", () => ({ countMyUnreadNotifications: vi.fn() }));

describe("RootLayout generateMetadata", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns Spanish metadata with title template, openGraph, and twitter card when locale is es", async () => {
    getLocaleMock.mockResolvedValue("es");
    const mod = await import("./layout");
    const meta = await mod.generateMetadata();

    expect(meta.title).toEqual({
      default: "RITUAL — Tu agenda de recitales",
      template: "%s | RITUAL",
    });
    expect(meta.description).toContain("recitales");
    expect(meta.openGraph).toMatchObject({
      type: "website",
      siteName: "RITUAL",
      locale: "es_AR",
      title: "RITUAL — Tu agenda de recitales",
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      title: "RITUAL — Tu agenda de recitales",
    });
  });

  it("returns English metadata with title template, openGraph, and twitter card when locale is en", async () => {
    getLocaleMock.mockResolvedValue("en");
    const mod = await import("./layout");
    const meta = await mod.generateMetadata();

    expect(meta.title).toEqual({
      default: "RITUAL — Your concert logbook",
      template: "%s | RITUAL",
    });
    expect(meta.description).toContain("Concert logbook");
    expect(meta.openGraph).toMatchObject({
      type: "website",
      siteName: "RITUAL",
      locale: "en_US",
      title: "RITUAL — Your concert logbook",
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      title: "RITUAL — Your concert logbook",
    });
  });
});
