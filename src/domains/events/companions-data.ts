import { createClient } from '@/src/core/lib/supabase/server'
import { getCurrentUserId } from '@/src/core/auth/session'
import {
    normalizeCompanionName,
    sanitizeCompanionForViewer,
    type AttendanceCompanion,
} from './companions'

interface RawCompanionRow {
    id: string
    attendance_id: string
    companion_user_id: string | null
    display_name: string
    profiles:
        | { username: string | null; is_public: boolean | null }
        | Array<{ username: string | null; is_public: boolean | null }>
        | null
}

function mapRawCompanion(row: RawCompanionRow): AttendanceCompanion {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
    return {
        id: row.id,
        attendance_id: row.attendance_id,
        companion_user_id: row.companion_user_id,
        display_name: row.display_name,
        username: profile?.username ?? null,
        is_public_profile: Boolean(profile?.is_public),
    }
}

export async function getCompanionsForAttendance(
    attendanceId: string,
    attendanceOwnerId: string
): Promise<AttendanceCompanion[]> {
    const viewerUserId = await getCurrentUserId()
    const supabase = await createClient()

    const { data, error } = await supabase
        .from('attendance_companions')
        .select('id, attendance_id, companion_user_id, display_name, profiles:companion_user_id(username, is_public)')
        .eq('attendance_id', attendanceId)
        .order('created_at', { ascending: true })

    if (error || !data) return []

    return (data as RawCompanionRow[]).map((row) =>
        sanitizeCompanionForViewer(mapRawCompanion(row), viewerUserId, attendanceOwnerId)
    )
}

export async function getCompanionsForAttendancesBatch(
    attendanceIds: readonly string[],
    attendanceOwnerId: string
): Promise<Map<string, AttendanceCompanion[]>> {
    const result = new Map<string, AttendanceCompanion[]>()
    if (attendanceIds.length === 0) return result

    const viewerUserId = await getCurrentUserId()
    const supabase = await createClient()

    const { data, error } = await supabase
        .from('attendance_companions')
        .select('id, attendance_id, companion_user_id, display_name, profiles:companion_user_id(username, is_public)')
        .in('attendance_id', attendanceIds)
        .order('created_at', { ascending: true })

    if (error || !data) return result

    for (const row of data as RawCompanionRow[]) {
        const mapped = sanitizeCompanionForViewer(
            mapRawCompanion(row),
            viewerUserId,
            attendanceOwnerId
        )
        const list = result.get(mapped.attendance_id) ?? []
        list.push(mapped)
        result.set(mapped.attendance_id, list)
    }

    return result
}

export async function addCompanionToAttendance(
    attendanceId: string,
    rawInput: string
): Promise<{ companion?: AttendanceCompanion; error?: string }> {
    const userId = await getCurrentUserId()
    if (!userId) return { error: 'Not authenticated' }

    const normalized = normalizeCompanionName(rawInput)
    if (!normalized) return { error: 'Companion name is required' }

    const supabase = await createClient()

    // Verify ownership of the attendance row
    const { data: attendance, error: attError } = await supabase
        .from('attendance')
        .select('id, user_id')
        .eq('id', attendanceId)
        .eq('user_id', userId)
        .single()

    if (attError || !attendance) {
        return { error: 'Attendance not found' }
    }

    let companionUserId: string | null = null
    let displayName = normalized
    let username: string | null = null
    let isPublicProfile = false

    // If input starts with @, attempt to resolve a public profile by username
    if (normalized.startsWith('@') && normalized.length > 1) {
        const handle = normalized.slice(1).trim().toLowerCase()
        const { data: profile } = await supabase
            .from('profiles')
            .select('id, username, display_name, is_public')
            .ilike('username', handle)
            .eq('is_public', true)
            .maybeSingle()

        if (profile) {
            companionUserId = profile.id
            displayName = profile.display_name?.trim() || `@${profile.username}`
            username = profile.username
            isPublicProfile = Boolean(profile.is_public)
        }
    }

    const { data: inserted, error: insertError } = await supabase
        .from('attendance_companions')
        .insert({
            attendance_id: attendanceId,
            companion_user_id: companionUserId,
            display_name: displayName,
        })
        .select('id, attendance_id, companion_user_id, display_name')
        .single()

    if (insertError || !inserted) {
        return { error: insertError?.message ?? 'Could not add companion' }
    }

    return {
        companion: {
            id: inserted.id,
            attendance_id: inserted.attendance_id,
            companion_user_id: inserted.companion_user_id,
            display_name: inserted.display_name,
            username,
            is_public_profile: isPublicProfile,
        },
    }
}

export async function removeCompanionFromAttendance(
    companionId: string
): Promise<{ ok: boolean; error?: string }> {
    const userId = await getCurrentUserId()
    if (!userId) return { ok: false, error: 'Not authenticated' }

    const supabase = await createClient()
    const { error } = await supabase
        .from('attendance_companions')
        .delete()
        .eq('id', companionId)

    if (error) return { ok: false, error: error.message }
    return { ok: true }
}
