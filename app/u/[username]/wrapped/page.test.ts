import { describe, it, expect, vi, beforeEach } from "vitest";

const rpcMock = vi.fn();

vi.mock("@/src/core/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc: (...args: unknown[]) => rpcMock(...args),
  }),
}));

describe("PublicWrappedPage generateMetadata", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns Wrapped metadata for /u/demo/wrapped", async () => {
    const { generateMetadata } = await import("./page");
    const meta = await generateMetadata({ params: Promise.resolve({ username: "demo" }) });
    expect(meta.title).toContain("@demo");
    expect(meta.title).toContain("Wrapped");
    expect(meta.openGraph).toMatchObject({
      type: "website",
      title: expect.stringContaining("Wrapped"),
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
    });
  });
});
