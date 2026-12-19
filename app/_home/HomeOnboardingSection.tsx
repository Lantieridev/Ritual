import { createClient } from '@/src/core/lib/supabase/server'
import { isDemoAccount } from '@/src/core/auth/demo-flag'
import { getServerDictionary } from '@/src/core/i18n/server'
import { getOnboardingState } from '@/src/domains/onboarding/service'
import { HomeOnboardingClient } from '@/src/domains/onboarding/components/HomeOnboardingClient'

export async function HomeOnboardingSection({ userId }: { userId: string }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const isDemo = isDemoAccount(user)
  if (isDemo) return null
  const [onboardingState, { dict }] = await Promise.all([
    getOnboardingState(supabase, userId, isDemo).catch(() => null),
    getServerDictionary(),
  ])
  if (!onboardingState) return null
  return (
    <div className="mx-auto max-w-5xl px-4 pt-4">
      <HomeOnboardingClient
        initialState={onboardingState}
        isDemo={isDemo}
        onboardingCopy={dict.onboarding}
        checklistCopy={dict.onboarding.checklist}
      />
    </div>
  )
}
