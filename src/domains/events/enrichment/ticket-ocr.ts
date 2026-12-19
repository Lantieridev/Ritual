export interface TicketOcrHints {
  date?: string
  time?: string
  lines: string[]
}

const ISO_DATE_RE = /\b(\d{4})-(\d{2})-(\d{2})\b/
const DMY_DATE_RE = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/
const TIME_RE = /\b([01]?\d|2[0-3]):([0-5]\d)(?:\s*(?:hs?|hrs?))?\b/i

/**
 * Extracts structured show hints (ISO date, HH:MM time, and non-empty lines)
 * from raw OCR text of a ticket photo so it can feed the silent enrichment
 * search without a separate flow.
 */
export function parseTicketOcrText(rawText: string): TicketOcrHints {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  let date: string | undefined
  const isoMatch = rawText.match(ISO_DATE_RE)
  if (isoMatch) {
    date = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`
  } else {
    const dmyMatch = rawText.match(DMY_DATE_RE)
    if (dmyMatch) {
      const day = dmyMatch[1].padStart(2, '0')
      const month = dmyMatch[2].padStart(2, '0')
      date = `${dmyMatch[3]}-${month}-${day}`
    }
  }

  let time: string | undefined
  const timeMatch = rawText.match(TIME_RE)
  if (timeMatch) {
    time = `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`
  }

  return { date, time, lines }
}
