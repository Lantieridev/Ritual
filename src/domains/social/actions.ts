'use server'

import { followUser, reportUserProfile, unfollowUser } from './service'

export async function followUserAction(targetUserId: string) {
  return followUser(targetUserId)
}

export async function unfollowUserAction(targetUserId: string) {
  return unfollowUser(targetUserId)
}

export async function reportUserProfileAction(targetUserId: string, reason: string) {
  return reportUserProfile(targetUserId, reason)
}
