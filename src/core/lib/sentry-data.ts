import type { init } from '@sentry/nextjs'

type DataCollection = NonNullable<NonNullable<Parameters<typeof init>[0]>['dataCollection']>

const IDENTIFYING_KEYS = ['forwarded', '-ip', 'remote-', 'via', '-user']

/**
 * Sentry 11 collects user info, cookies, request and response bodies and database values unless told
 * otherwise. This keeps the restrictive defaults of Sentry 10, so no personal data leaves the app.
 */
export const SENTRY_DATA_COLLECTION: DataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: {
    request: { deny: IDENTIFYING_KEYS },
    response: { deny: IDENTIFYING_KEYS },
  },
  httpBodies: [],
  urlQueryParams: { deny: IDENTIFYING_KEYS },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  graphQL: { document: false, variables: false },
}
