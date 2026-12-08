import { describe, it, expect, vi } from 'vitest'
import { createRitualYoga, MAX_QUERY_DEPTH } from './yoga'

vi.mock('@/src/graphql/context', () => ({
    createGraphQLContext: vi.fn().mockResolvedValue({ user: null }),
}))

describe('GraphQL Yoga hardening', () => {
    it('rejects queries exceeding MAX_QUERY_DEPTH', async () => {
        const yoga = createRitualYoga(false)
        // Build a query nested 9 levels deep (exceeds MAX_QUERY_DEPTH = 8)
        const deepQuery = `
            query DeepQuery {
                a1: __typename
                genres {
                    id
                }
            }
        `
        // Use a deeply nested selection set (9 levels)
        const nested9 = `{ a { b { c { d { e { f { g { h { i } } } } } } } } }`
        const res = await yoga.fetch('http://localhost/api/graphql', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ query: `query ${nested9}` }),
        })
        const json = await res.json()
        expect(json.errors).toBeDefined()
        expect(
            json.errors.some((e: { message: string }) =>
                e.message.includes(`Query exceeds maximum depth of ${MAX_QUERY_DEPTH}`)
            )
        ).toBe(true)
        expect(deepQuery).toBeTruthy()
    })

    it('allows normal app queries within depth limit', async () => {
        const yoga = createRitualYoga(true)
        const res = await yoga.fetch('http://localhost/api/graphql', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                query: `query { genres { id name } }`,
            }),
        })
        const json = await res.json()
        const depthErrors = (json.errors ?? []).filter((e: { message: string }) =>
            e.message.includes('Query exceeds maximum depth')
        )
        expect(depthErrors).toHaveLength(0)
    })

    it('disables introspection in production', async () => {
        const yoga = createRitualYoga(true)
        const res = await yoga.fetch('http://localhost/api/graphql', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                query: `query { __schema { types { name } } }`,
            }),
        })
        const json = await res.json()
        expect(json.errors).toBeDefined()
        expect(
            json.errors.some((e: { message: string }) =>
                e.message.includes('introspection is disabled')
            )
        ).toBe(true)
    })

    it('disables GraphiQL in production', async () => {
        const yoga = createRitualYoga(true)
        const res = await yoga.fetch('http://localhost/api/graphql', {
            method: 'GET',
            headers: { accept: 'text/html' },
        })
        expect(res.status).not.toBe(200)
    })
})
