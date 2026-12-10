// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { GuestValueProp } from "./GuestValueProp";

describe("GuestValueProp", () => {
  it("renders Spanish value proposition, CTAs, and 4 feature cards", () => {
    render(<GuestValueProp locale="es" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/tu historia en vivo/i);
    expect(screen.getByRole("link", { name: /crear cuenta/i })).toHaveAttribute("href", "/login");
    expect(screen.getByText(/archivo de entradas/i)).toBeInTheDocument();
    expect(screen.getByText(/números y gastos/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /wrapped anual/i })).toBeInTheDocument();
    expect(screen.getByText(/modo recital/i)).toBeInTheDocument();
  });

  it("renders English value proposition, CTAs, and 4 feature cards", () => {
    render(<GuestValueProp locale="en" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/your live music story/i);
    expect(screen.getByRole("link", { name: /create account/i })).toHaveAttribute("href", "/login");
    expect(screen.getByText(/ticket-stub archive/i)).toBeInTheDocument();
    expect(screen.getByText(/stats & expenses/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /annual wrapped/i })).toBeInTheDocument();
    expect(screen.getByText(/concert mode/i)).toBeInTheDocument();
  });
});
