// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  I18nProvider,
  formatCurrency,
  formatDate,
  formatNumber,
  resolveLocaleFromAcceptLanguage,
} from "./index";
import { Footer } from "@/src/core/components/layout/Footer";
import { SkipLink } from "@/src/core/components/layout/SkipLink";
import { LanguageSwitcher } from "@/src/core/components/layout/LanguageSwitcher";

const refreshMock = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

describe("i18n core", () => {
  it("resolves locale from Accept-Language header", () => {
    expect(resolveLocaleFromAcceptLanguage(null)).toBe("es-AR");
    expect(resolveLocaleFromAcceptLanguage("es-AR,es;q=0.9,en;q=0.8")).toBe("es-AR");
    expect(resolveLocaleFromAcceptLanguage("en-US,en;q=0.9,es;q=0.8")).toBe("en");
    expect(resolveLocaleFromAcceptLanguage("fr-FR,fr;q=0.9")).toBe("es-AR");
  });

  it("formats dates, numbers, and currency per locale", () => {
    const date = new Date("2026-03-15T12:00:00Z");
    expect(formatDate(date, "es-AR")).toContain("2026");
    expect(formatDate(date, "en")).toContain("2026");
    expect(formatNumber(12500, "es-AR")).toContain("12");
    expect(formatNumber(12500, "en")).toBe("12,500");
    expect(formatCurrency(15000, "es-AR", "ARS")).toContain("15");
    expect(formatCurrency(15000, "en", "ARS")).toContain("15,000");
  });

  it("renders Footer and SkipLink in both es-AR and en", () => {
    const { rerender } = render(
      <I18nProvider initialLocale="es-AR">
        <SkipLink />
        <Footer />
      </I18nProvider>
    );
    expect(screen.getByText("Saltar al contenido")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Buscar" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Archivo" })).toBeInTheDocument();

    rerender(
      <I18nProvider key="en" initialLocale="en">
        <SkipLink />
        <Footer />
      </I18nProvider>
    );
    expect(screen.getByText("Skip to content")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Search" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Archive" })).toBeInTheDocument();
  });

  it("switches locale and sets cookie in LanguageSwitcher", async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider initialLocale="es-AR">
        <LanguageSwitcher />
      </I18nProvider>
    );
    await user.click(screen.getByRole("button", { name: /Inglés/i }));
    expect(document.cookie).toContain("ritual_locale=en");
    expect(refreshMock).toHaveBeenCalled();
  });
});
