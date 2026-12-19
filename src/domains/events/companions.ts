export interface AttendanceCompanion {
    id: string
    attendance_id: string
    companion_user_id: string | null
    display_name: string
    username: string | null
    is_public_profile: boolean
}

export interface CompanionInput {
    displayName: string
    companionUserId?: string | null
}

export interface CrewStat {
    key: string
    displayName: string
    username: string | null
    count: number
}

const MAX_COMPANION_NAME_LENGTH = 80

/**
 * Normalizes a free-text companion name or @username input.
 * Returns null if empty after trimming.
 */
export function normalizeCompanionName(raw: string): string | null {
    const trimmed = raw.trim()
    if (!trimmed) return null
    return trimmed.slice(0, MAX_COMPANION_NAME_LENGTH)
}

/**
 * Applies privacy rules for linked users:
 * - The attendance owner and the linked user themselves can see the user link.
 * - Other viewers only see the linked username/userId if the companion's profile is public;
 *   otherwise the link is redacted and only the display_name is shown.
 */
export function sanitizeCompanionForViewer(
    companion: AttendanceCompanion,
    viewerUserId: string | null,
    attendanceOwnerId: string
): AttendanceCompanion {
    const isOwner = viewerUserId !== null && viewerUserId === attendanceOwnerId
    const isSelf = viewerUserId !== null && companion.companion_user_id === viewerUserId

    if (isOwner || isSelf || companion.is_public_profile) {
        return companion
    }

    return {
        ...companion,
        companion_user_id: null,
        username: null,
    }
}

/**
 * Aggregates companions across attended shows into sorted crew stats
 * (e.g. "went to 7 shows with Ana").
 */
export function aggregateTopCompanions(
    companionsByAttendance: AttendanceCompanion[][],
    limit = 5
): CrewStat[] {
    const counts = new Map<string, CrewStat>()

    for (const list of companionsByAttendance) {
        const seenInShow = new Set<string>()
        for (const comp of list) {
            const key = comp.companion_user_id
                ? `user:${comp.companion_user_id}`
                : `name:${comp.display_name.trim().toLowerCase()}`

            if (seenInShow.has(key)) continue
            seenInShow.add(key)

            const existing = counts.get(key)
            if (existing) {
                existing.count += 1
            } else {
                counts.set(key, {
                    key,
                    displayName: comp.display_name,
                    username: comp.username,
                    count: 1,
                })
            }
        }
    }

    return Array.from(counts.values())
        .sort((a, b) => b.count - a.count || a.displayName.localeCompare(b.displayName))
        .slice(0, limit)
}
