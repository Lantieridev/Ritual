import { describe, it, expect, vi, beforeEach } from "vitest";

const rpcMock = vi.fn();

vi.mock("@/src/core/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc: (...args: unknown[]) => rpcMock(...args),
    auth: { getUser: async () => ({ data: { user: null } }) },
  }),
}));

describe("PublicProfilePage generateMetadata", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns demo metadata for /u/demo", async () => {
    const { generateMetadata } = await import("./page");
    const meta = await generateMetadata({ params: Promise.resolve({ username: "demo" }) });
    expect(meta.title).toContain("@demo");
    expect(meta.openGraph).toMatchObject({
      type: "profile",
      title: expect.stringContaining("@demo"),
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
    });
  });

  it("returns profile metadata for a real public user", async () => {
    rpcMock.mockResolvedValue({
      data: [
        {
          id: "u-1",
          username: "alice",
          bio: "Live music fan",
          location: "Buenos Aires",
          attended_shows_count: 12,
          followers_count: 5,
          following_count: 8,
          avatar_url: null,
        },
      ],
      error: null,
    });
    const { generateMetadata } = await import("./page");
    const meta = await generateMetadata({ params: Promise.resolve({ username: "alice" }) });
    expect(meta.title).toContain("@alice");
    expect(meta.description).toBe("Live music fan");
    expect(meta.openGraph).toMatchObject({
      type: "profile",
      title: expect.stringContaining("@alice"),
    });
  });
});
