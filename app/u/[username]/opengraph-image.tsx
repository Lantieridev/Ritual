import { ImageResponse } from 'next/og'

export const alt = 'Perfil público en RITUAL'
export const size = {
  width: 1200,
  height: 630,
}
export const contentType = 'image/png'

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params

  return new ImageResponse(
    (
      <div
        style={{
          background: '#09090b',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px',
          fontFamily: 'sans-serif',
          color: '#f4f4f5',
          border: '8px solid #dc2626',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 32, fontWeight: 900, letterSpacing: '0.2em', color: '#dc2626' }}>
            RITUAL
          </span>
          <span style={{ fontSize: 20, color: '#a1a1aa', letterSpacing: '0.14em' }}>
            PERFIL PÚBLICO
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h1
            style={{
              fontSize: 72,
              fontWeight: 900,
              margin: 0,
              lineHeight: 1.05,
              color: '#ffffff',
            }}
          >
            @{username}
          </h1>
          <p style={{ fontSize: 28, color: '#d4d4d8', margin: 0 }}>
            Shows asistidos, bandas favoritas y Wrapped en vivo.
          </p>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 22, color: '#a1a1aa', letterSpacing: '0.08em' }}>
            SHOWS · ARTISTAS · WRAPPED
          </span>
          <span style={{ fontSize: 22, color: '#dc2626', fontWeight: 700 }}>
            ritual
          </span>
        </div>
      </div>
    ),
    { ...size }
  )
}
