import * as Sentry from '@sentry/nextjs'
import { SENTRY_DATA_COLLECTION } from '@/src/core/lib/sentry-data'

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN,

  // Lower sample rate in production to stay within quota while keeping full traces in dev.
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

  // Setting this option to true will print useful information to the console while debugging
  debug: false,

  dataCollection: SENTRY_DATA_COLLECTION,
})
