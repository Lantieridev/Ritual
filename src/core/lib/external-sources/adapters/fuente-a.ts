import crypto from 'crypto'
import { FutureEvent } from '@/src/core/types'
import { ExternalSearchRequest, ExternalSearchResponse, ExternalSourceAdapter } from '../types'
import { fetchWithRetry } from '@/src/core/lib/http'

export const fuente-aAdapter: ExternalSourceAdapter = {
  id: 'fuente-a',
  name: 'All Access',
  type: 'scrape',
  isConfigured: () => true,
  search: async (query: ExternalSearchRequest): Promise<ExternalSearchResponse> => {
    try {
      const res = await fetchWithRetry('https://www.fuente-a.com.ar/', {
        method: 'GET'
      })

      if (!res.ok) {
        return { events: [], total: 0, error: `fuente-a responded with status: ${res.status}` }
      }

      const html = await res.text()
      const events = parsefuente-aHTML(html, query)

      return {
        events,
        total: events.length
      }
    } catch (error) {
      console.error('fuente-a adapter error:', error)
      return { events: [], total: 0, error: 'Failed to scrape fuente-a' }
    }
  }
}

export function parsefuente-aHTML(html: string, query: ExternalSearchRequest): FutureEvent[] {
  const match = html.match(/window\.App\s*=\s*new\s*\(require\('app\/app'\)\)\(([\s\S]*?)\);\r?\n/)
  if (!match) return []

  let data
  try {
    data = JSON.parse(match[1])
  } catch {
    return []
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawCards: any[] = []
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function findCards(obj: any) {
    if (!obj || typeof obj !== 'object') return
    if (Array.isArray(obj.cards)) {
      rawCards.push(...obj.cards)
    }
    Object.values(obj).forEach(v => findCards(v))
  }
  findCards(data)

  const events: FutureEvent[] = []
  const seenUrls = new Set<string>()

  for (const card of rawCards) {
    if (!card.title) continue

    const title = String(card.title).trim()
    let url = String(card.link || '')
    if (url.startsWith('../')) {
      url = 'https://www.fuente-a.com.ar/' + url.substring(3)
    } else if (url.startsWith('/')) {
      url = 'https://www.fuente-a.com.ar' + url
    }

    if (seenUrls.has(url)) continue
    seenUrls.add(url)

    // filter by keyword
    if (query.keyword && !title.toLowerCase().includes(query.keyword.toLowerCase())) {
      continue
    }

    const hash = crypto.createHash('md5').update(url || title).digest('hex').substring(0, 8)
    events.push({
      id: `fuente-a-${hash}`,
      title,
      datetime: card.line1 || card.description || '',
      venue: {
        name: 'All Access', // Their cards often omit venue or put it in title, we fallback
        city: query.city || null
      },
      lineup: [],
      url: url || 'https://www.fuente-a.com.ar/',
      image: card.imgUrl
    })
  }

  return events
}
