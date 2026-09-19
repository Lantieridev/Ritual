import { ExternalSearchResponse, ExternalSourceAdapter } from '../types'

export const ventiAdapter: ExternalSourceAdapter = {
  id: 'fuente-g',
  name: 'fuente-g',
  type: 'api',
  isConfigured: () => true,
  /**
   * Roto de verdad, confirmado en vivo (no un típico "el sitio está caído
   * momentáneamente"): fuente-g.com.ar migró a fuente-g.live y el JSON endpoint
   * `/api/event/` que este adapter llamaba ya no existe (404 permanente,
   * no transitorio). El sitio nuevo es un SPA renderizado 100% client-side
   * -un fetch de servidor a `fuente-g.live/eventos` devuelve un shell de
   * ~3.8KB sin ningún dato de evento adentro, así que tampoco hay HTML para
   * scrapear con cheerio como hacen los demás adapters `type: 'scrape'`.
   *
   * La única forma real de sacar datos de ahí sería un browser headless
   * ejecutando el JS del sitio -infraestructura que no existe en este
   * repo, y se decidió no sumarla (ver docs/adr/0004). Así que en vez de
   * seguir pegándole a una URL muerta todos los días en el cron, esto
   * devuelve el error explicado sin gastar el fetch.
   */
  search: async (): Promise<ExternalSearchResponse> => {
    return {
      events: [],
      total: 0,
      error: 'fuente-g migró a fuente-g.live (SPA client-side); el API endpoint viejo ya no existe y el sitio nuevo necesita un browser headless para leer sus eventos -descartado (ADR 0004).',
    }
  },
}
