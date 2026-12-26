export interface RobotsRules {
  allow: string[]
  disallow: string[]
  crawlDelaySeconds: number | null
}

/**
 * Parses robots.txt for a given user-agent, falling back to `*` rules when
 * no agent-specific section exists.
 */
export function parseRobotsTxt(content: string, userAgent = 'RitualBot'): RobotsRules {
  const lines = content.split(/\r?\n/)
  const targetAgent = userAgent.toLowerCase()

  const agentRules: RobotsRules = { allow: [], disallow: [], crawlDelaySeconds: null }
  const wildcardRules: RobotsRules = { allow: [], disallow: [], crawlDelaySeconds: null }

  let activeAgents: string[] = []
  let seenRuleInGroup = false
  let matchedSpecificAgent = false

  for (const rawLine of lines) {
    const line = rawLine.replace(/#.*$/, '').trim()
    if (!line) {
      activeAgents = []
      seenRuleInGroup = false
      continue
    }

    const colonIdx = line.indexOf(':')
    if (colonIdx === -1) continue

    const directive = line.slice(0, colonIdx).trim().toLowerCase()
    const value = line.slice(colonIdx + 1).trim()

    if (directive === 'user-agent') {
      if (seenRuleInGroup) {
        activeAgents = []
        seenRuleInGroup = false
      }
      const agent = value.toLowerCase()
      activeAgents.push(agent)
      if (agent && agent !== '*' && targetAgent.includes(agent)) {
        matchedSpecificAgent = true
      }
      continue
    }

    seenRuleInGroup = true
    const matchesAgent = activeAgents.some((a) => a !== '*' && targetAgent.includes(a))
    const matchesWildcard = activeAgents.includes('*')
    if (!matchesAgent && !matchesWildcard) continue

    const bucket = matchesAgent ? agentRules : wildcardRules
    if (directive === 'allow' && value) {
      bucket.allow.push(value)
    } else if (directive === 'disallow' && value) {
      bucket.disallow.push(value)
    } else if (directive === 'crawl-delay') {
      const parsed = Number.parseFloat(value)
      if (Number.isFinite(parsed) && parsed >= 0) {
        bucket.crawlDelaySeconds = parsed
      }
    }
  }

  return matchedSpecificAgent ? agentRules : wildcardRules
}

/**
 * Checks whether `targetUrl` is allowed by `robotsTxt` for `userAgent`.
 * Longer matching path prefixes take precedence (Allow wins ties).
 */
export function isUrlAllowedByRobots(
  robotsTxt: string,
  targetUrl: string,
  userAgent = 'RitualBot'
): boolean {
  if (!robotsTxt.trim()) return true

  let pathname = '/'
  try {
    pathname = new URL(targetUrl).pathname || '/'
  } catch {
    return false
  }

  const rules = parseRobotsTxt(robotsTxt, userAgent)
  let bestAllow = -1
  for (const prefix of rules.allow) {
    if (pathname.startsWith(prefix) && prefix.length > bestAllow) {
      bestAllow = prefix.length
    }
  }

  let bestDisallow = -1
  for (const prefix of rules.disallow) {
    if (pathname.startsWith(prefix) && prefix.length > bestDisallow) {
      bestDisallow = prefix.length
    }
  }

  if (bestDisallow === -1) return true
  return bestAllow >= bestDisallow
}

export function getCrawlDelayMs(
  robotsTxt: string,
  userAgent = 'RitualBot',
  defaultMs = 1000
): number {
  if (!robotsTxt.trim()) return defaultMs
  const rules = parseRobotsTxt(robotsTxt, userAgent)
  if (rules.crawlDelaySeconds === null) return defaultMs
  return Math.max(defaultMs, Math.round(rules.crawlDelaySeconds * 1000))
}

export async function fetchRobotsTxt(
  origin: string,
  fetchFn: typeof fetch = fetch
): Promise<string> {
  try {
    const res = await fetchFn(`${origin}/robots.txt`, {
      headers: { 'User-Agent': 'RitualBot/1.0 (+https://ritual.ar)' },
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) return ''
    return await res.text()
  } catch {
    return ''
  }
}
