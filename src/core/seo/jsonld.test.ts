import { describe, it, expect } from "vitest";
import {
  generateWebApplicationJsonLd,
  generateMusicGroupJsonLd,
  generateMusicVenueJsonLd,
  generateFestivalJsonLd,
} from "./jsonld";

describe("SEO JSON-LD generators", () => {
  it("generates WebApplication JSON-LD", () => {
    const ld = generateWebApplicationJsonLd("https://ritual.example", "es");
    expect(ld["@context"]).toBe("https://schema.org");
    expect(ld["@type"]).toBe("WebApplication");
    expect(ld.name).toBe("RITUAL");
    expect(ld.url).toBe("https://ritual.example");
    expect(ld.applicationCategory).toBe("EntertainmentApplication");
  });

  it("generates MusicGroup JSON-LD", () => {
    const ld = generateMusicGroupJsonLd(
      { id: "art-1", name: "Bandalos Chinos", genre: "Indie Pop" },
      "https://ritual.example"
    );
    expect(ld["@type"]).toBe("MusicGroup");
    expect(ld.name).toBe("Bandalos Chinos");
    expect(ld.genre).toBe("Indie Pop");
    expect(ld.url).toBe("https://ritual.example/artists/art-1");
  });

  it("generates MusicVenue JSON-LD", () => {
    const ld = generateMusicVenueJsonLd(
      { id: "ven-1", name: "Estadio Obras", city: "Buenos Aires", address: "Av. del Libertador 7395" },
      "https://ritual.example"
    );
    expect(ld["@type"]).toBe("MusicVenue");
    expect(ld.name).toBe("Estadio Obras");
    expect(ld.url).toBe("https://ritual.example/venues/ven-1");
    expect(ld.address).toMatchObject({
      "@type": "PostalAddress",
      addressLocality: "Buenos Aires",
      streetAddress: "Av. del Libertador 7395",
    });
  });

  it("generates Festival JSON-LD", () => {
    const ld = generateFestivalJsonLd(
      { id: "fest-1", name: "Quilmes Rock", startDate: "2026-04-12", endDate: "2026-04-13", city: "Buenos Aires" },
      "https://ritual.example"
    );
    expect(ld["@type"]).toBe("Festival");
    expect(ld.name).toBe("Quilmes Rock");
    expect(ld.startDate).toBe("2026-04-12");
    expect(ld.endDate).toBe("2026-04-13");
    expect(ld.url).toBe("https://ritual.example/festivals/fest-1");
  });
});
