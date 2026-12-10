import { yoga } from '@/src/graphql/yoga'
import { createRateLimiter, getClientIpFromHeaders, rateLimitResponse } from '@/src/core/lib/rate-limit'

const graphqlLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 120 })

// Envueltas con nuestra propia firma (en vez de reexportar
// yoga.handleRequest directo) porque el validador de tipos de rutas de
// Next.js espera (request, { params }) y el segundo parámetro de Yoga no
// matchea esa forma estructuralmente.
export async function GET(request: Request) {
    const limit = graphqlLimiter.check(getClientIpFromHeaders(request.headers))
    if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds)
    return yoga.handleRequest(request, {})
}

export async function POST(request: Request) {
    const limit = graphqlLimiter.check(getClientIpFromHeaders(request.headers))
    if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds)
    return yoga.handleRequest(request, {})
}

export async function OPTIONS(request: Request) {
    return yoga.handleRequest(request, {})
}
