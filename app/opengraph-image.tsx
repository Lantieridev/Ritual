import { ImageResponse } from "next/og";

export const alt = "RITUAL — Concert Logbook";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          background: "#09090b",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          fontFamily: "sans-serif",
          color: "#f4f4f5",
          border: "8px solid #dc2626",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 36, fontWeight: 900, letterSpacing: "0.22em", color: "#dc2626" }}>
            RITUAL
          </span>
          <span style={{ fontSize: 20, color: "#a1a1aa", letterSpacing: "0.14em" }}>
            CONCERT LOGBOOK
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <h1
            style={{
              fontSize: 72,
              fontWeight: 900,
              textTransform: "uppercase",
              margin: 0,
              lineHeight: 1.05,
              color: "#ffffff",
            }}
          >
            TU AGENDA DE RECITALES
          </h1>
          <p style={{ fontSize: 30, color: "#d4d4d8", margin: 0, maxWidth: "900px" }}>
            Itinerarios, entradas, gastos y tu Wrapped anual en vivo.
          </p>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 22, color: "#a1a1aa", letterSpacing: "0.08em" }}>
            TICKETS · STATS · WRAPPED
          </span>
          <span style={{ fontSize: 22, color: "#dc2626", fontWeight: 700 }}>
            ritual
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
