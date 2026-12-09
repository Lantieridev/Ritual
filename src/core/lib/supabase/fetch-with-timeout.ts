const REQUEST_TIMEOUT_MS = 8000

/**
 * Fails a request after REQUEST_TIMEOUT_MS instead of waiting for Supabase to
 * time out on its own. Without this, requests can hang for a long time when
 * the backend is paused or unreachable.
 */
export async function fetchWithTimeout(
    input: RequestInfo | URL,
    init?: RequestInit
): Promise<Response> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    const upstreamSignal = init?.signal
    const forwardAbort = () => controller.abort()

    if (upstreamSignal) {
        if (upstreamSignal.aborted) controller.abort()
        else upstreamSignal.addEventListener('abort', forwardAbort, { once: true })
    }

    try {
        return await fetch(input, { ...init, signal: controller.signal })
    } finally {
        clearTimeout(timer)
        upstreamSignal?.removeEventListener('abort', forwardAbort)
    }
}
