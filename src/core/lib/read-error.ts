/**
 * A read that failed for infrastructure reasons (Supabase unreachable,
 * timeout, RLS/API error) — distinct from a read that legitimately found no
 * rows. Pages catch this via the Next.js error boundary, which offers retry.
 */
export class ReadError extends Error {
    readonly entity: string

    constructor(entity: string, cause?: unknown) {
        super(`No pudimos cargar ${entity}. Revisá tu conexión e intentá de nuevo.`)
        this.name = 'ReadError'
        this.entity = entity
        this.cause = cause
    }
}

export function readError(entity: string, cause: unknown): ReadError {
    console.error(`[read] Failed to load ${entity}:`, cause)
    return new ReadError(entity, cause)
}
