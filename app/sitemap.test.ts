import { describe, it, expect, vi, beforeEach } from "vitest";

const fromMock = vi.fn();

vi.mock("@/src/core/lib/app-url", () => ({
  getAppBaseUrl: () => "https://ritual.example",
}));

vi.mock("@/src/core/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (...args: unknown[]) => fromMock(...args),
  }),
}));

describe("sitemap", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fromMock.mockImplementation((table: string) => {
      const dataMap: Record<string, unknown[]> = {
        artists: [{ id: "art-1", updated_at: "2026-01-01T00:00:00Z" }],
        venues: [{ id: "ven-1", updated_at: "2026-01-02T00:00:00Z" }],
        festivals: [{ id: "fest-1", updated_at: "2026-01-03T00:00:00Z" }],
        profiles: [{ username: "alice", updated_at: "2026-01-04T00:00:00Z" }],
      };
      const chain = {
        select: () => chain,
        eq: () => chain,
        not: () => chain,
        limit: () => Promise.resolve({ data: dataMap[table] ?? [], error: null }),
      };
      return chain;
    });
  });

  it("includes static discovery routes and dynamic artists, venues, festivals, and public profiles without /events/", async () => {
    const { default: sitemap } = await import("./sitemap");
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls).toContain("https://ritual.example");
    expect(urls).toContain("https://ritual.example/artists");
    expect(urls).toContain("https://ritual.example/venues");
    expect(urls).toContain("https://ritual.example/festivals");
    expect(urls).toContain("https://ritual.example/buscar");
    expect(urls).toContain("https://ritual.example/artists/art-1");
    expect(urls).toContain("https://ritual.example/venues/ven-1");
    expect(urls).toContain("https://ritual.example/festivals/fest-1");
    expect(urls).toContain("https://ritual.example/u/alice");
    expect(urls.some((u) => u.includes("/events/"))).toBe(false);
  });
});
