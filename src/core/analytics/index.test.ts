import { describe, it, expect, vi, beforeEach } from "vitest";

const trackMock = vi.fn();

vi.mock("@vercel/analytics", () => ({
  track: (...args: unknown[]) => trackMock(...args),
}));

describe("trackEvent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("tracks conversion events without PII", async () => {
    const { trackEvent } = await import("./index");
    trackEvent("demo_login_clicked", { variant: "panel" });
    expect(trackMock).toHaveBeenCalledWith("demo_login_clicked", { variant: "panel" });
  });

  it("tracks events without properties", async () => {
    const { trackEvent } = await import("./index");
    trackEvent("onboarding_completed");
    expect(trackMock).toHaveBeenCalledWith("onboarding_completed", undefined);
  });
});
