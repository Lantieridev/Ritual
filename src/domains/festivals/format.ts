import { formatDate } from '@/src/core/lib/utils'

/**
 * Rango de fechas de un festival. `startDate`/`endDate` son columnas `date`
 * ("YYYY-MM-DD"): se pasan como string para que formatDate las trate como días
 * calendario. Convertirlas antes con `new Date()` las vuelve un instante UTC
 * y en la zona de la app salían un día antes.
 */
export function formatFestivalRange(startDate: string, endDate: string | null | undefined): string {
  const start = formatDate(startDate)
  if (!endDate || endDate === startDate) return start
  return `${start} — ${formatDate(endDate, { day: 'numeric', month: 'long' })}`
}
