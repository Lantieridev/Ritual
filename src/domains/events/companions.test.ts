import { describe, it, expect } from 'vitest'
import {
    normalizeCompanionName,
    sanitizeCompanionForViewer,
    aggregateTopCompanions,
    type AttendanceCompanion,
} from './companions'

describe('normalizeCompanionName', () => {
    it('trims whitespace and returns null for empty strings', () => {
        expect(normalizeCompanionName('   ')).toBeNull()
        expect(normalizeCompanionName('')).toBeNull()
        expect(normalizeCompanionName('  Ana  ')).toBe('Ana')
    })

    it('truncates names longer than 80 characters', () => {
        const longName = 'A'.repeat(100)
        expect(normalizeCompanionName(longName)).toHaveLength(80)
    })
})

describe('sanitizeCompanionForViewer', () => {
    const baseCompanion: AttendanceCompanion = {
        id: 'c1',
        attendance_id: 'a1',
        companion_user_id: 'u-ana',
        display_name: 'Ana',
        username: 'ana',
        is_public_profile: false,
    }

    it('keeps user link for the attendance owner', () => {
        const result = sanitizeCompanionForViewer(baseCompanion, 'u-owner', 'u-owner')
        expect(result.companion_user_id).toBe('u-ana')
        expect(result.username).toBe('ana')
    })

    it('keeps user link for the linked companion themselves', () => {
        const result = sanitizeCompanionForViewer(baseCompanion, 'u-ana', 'u-owner')
        expect(result.companion_user_id).toBe('u-ana')
        expect(result.username).toBe('ana')
    })

    it('redacts user link for other viewers when profile is private', () => {
        const result = sanitizeCompanionForViewer(baseCompanion, 'u-other', 'u-owner')
        expect(result.companion_user_id).toBeNull()
        expect(result.username).toBeNull()
        expect(result.display_name).toBe('Ana')
    })

    it('keeps user link for other viewers when profile is public', () => {
        const publicCompanion = { ...baseCompanion, is_public_profile: true }
        const result = sanitizeCompanionForViewer(publicCompanion, null, 'u-owner')
        expect(result.companion_user_id).toBe('u-ana')
        expect(result.username).toBe('ana')
    })
})

describe('aggregateTopCompanions', () => {
    it('aggregates counts per companion and deduplicates within the same show', () => {
        const shows: AttendanceCompanion[][] = [
            [
                {
                    id: '1',
                    attendance_id: 'a1',
                    companion_user_id: 'u-ana',
                    display_name: 'Ana',
                    username: 'ana',
                    is_public_profile: true,
                },
                {
                    id: '2',
                    attendance_id: 'a1',
                    companion_user_id: 'u-ana',
                    display_name: 'Ana',
                    username: 'ana',
                    is_public_profile: true,
                },
            ],
            [
                {
                    id: '3',
                    attendance_id: 'a2',
                    companion_user_id: 'u-ana',
                    display_name: 'Ana',
                    username: 'ana',
                    is_public_profile: true,
                },
                {
                    id: '4',
                    attendance_id: 'a2',
                    companion_user_id: null,
                    display_name: 'Lucho',
                    username: null,
                    is_public_profile: false,
                },
            ],
        ]

        const stats = aggregateTopCompanions(shows)
        expect(stats).toEqual([
            { key: 'user:u-ana', displayName: 'Ana', username: 'ana', count: 2 },
            { key: 'name:lucho', displayName: 'Lucho', username: null, count: 1 },
        ])
    })
})
