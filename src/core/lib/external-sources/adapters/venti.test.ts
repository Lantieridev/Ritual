import { describe, it, expect } from 'vitest'
import { ventiAdapter } from './fuente-g'

// fuente-g.com.ar migró a fuente-g.live (SPA client-side, sin API ni HTML
// scrapeable desde el servidor) -confirmado en vivo, ver el comentario en
// fuente-g.ts. El adapter queda registrado pero reporta el error real en vez
// de pegarle a una URL muerta todos los días.
describe('fuente-g Adapter', () => {
  it('reports the known-broken state instead of calling the dead API', async () => {
    const result = await ventiAdapter.search({ keyword: 'fuente-g' })

    expect(result.events).toHaveLength(0)
    expect(result.error).toContain('fuente-g.live')
  })
})
