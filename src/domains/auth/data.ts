import { createClient } from '@/src/core/lib/supabase/server'
import { readError } from '@/src/core/lib/read-error'
import { Profile } from '@/src/core/types'
import { DEMO_USERNAME, DEMO_USER_ID, isDemoId } from '@/src/domains/demo/data'

const PROFILE_SELECT =
    'id, role, username, full_name, avatar_url, website, bio, location, updated_at, onboarding_completed_at'

export async function getProfile(userId?: string): Promise<Profile | null> {
    const supabase = await createClient()

    let targetId = userId

    if (!targetId) {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return null
        targetId = user.id
    }

    const { data, error } = await supabase
        .from('profiles')
        .select(PROFILE_SELECT)
        .eq('id', targetId)
        .single()

    if (error) {
        if (error.code === 'PGRST116') {
            return null
        }
        throw readError('el perfil', error)
    }

    return data as Profile
}

/**
 * Usernames de varios usuarios, por id — para el DataLoader de
 * `Expense.ownerUsername` (issue #58): un gasto compartido necesita mostrar
 * quién lo pagó, no sólo quién está tageado en el split.
 */
export async function getUsernamesByIdsBatch(userIds: readonly string[]): Promise<Array<string | null>> {
    // Sample ids are not uuids: sending them makes Postgres reject the whole query.
    const storedIds = userIds.filter((id) => !isDemoId(id))
    const usernameById = new Map<string, string | null>([[DEMO_USER_ID, DEMO_USERNAME]])

    if (storedIds.length > 0) {
        const supabase = await createClient()
        const { data, error } = await supabase.from('profiles').select('id, username').in('id', storedIds)
        if (error) console.error('Error cargando usernames:', error)
        for (const p of data ?? []) usernameById.set(p.id, p.username as string | null)
    }

    return userIds.map((id) => usernameById.get(id) ?? null)
}
