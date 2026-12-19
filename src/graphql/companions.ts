import { builder } from './builder'
import {
    addCompanionToAttendance,
    removeCompanionFromAttendance,
} from '@/src/domains/events/companions-data'

const AttendanceCompanionRef = builder.simpleObject('AttendanceCompanion', {
    fields: (t) => ({
        id: t.id(),
        attendanceId: t.string(),
        companionUserId: t.string({ nullable: true }),
        displayName: t.string(),
        username: t.string({ nullable: true }),
    }),
})

builder.mutationField('addAttendanceCompanion', (t) =>
    t.field({
        type: AttendanceCompanionRef,
        nullable: true,
        args: {
            attendanceId: t.arg.id({ required: true }),
            name: t.arg.string({ required: true }),
        },
        resolve: async (_root, args, ctx) => {
            if (!ctx.user) {
                throw new Error('Not authenticated')
            }
            const result = await addCompanionToAttendance(
                String(args.attendanceId),
                args.name
            )
            if (result.error || !result.companion) {
                throw new Error(result.error ?? 'Could not add companion')
            }
            return {
                id: result.companion.id,
                attendanceId: result.companion.attendance_id,
                companionUserId: result.companion.companion_user_id,
                displayName: result.companion.display_name,
                username: result.companion.username,
            }
        },
    })
)

builder.mutationField('removeAttendanceCompanion', (t) =>
    t.field({
        type: 'Boolean',
        args: {
            companionId: t.arg.id({ required: true }),
        },
        resolve: async (_root, args, ctx) => {
            if (!ctx.user) {
                throw new Error('Not authenticated')
            }
            const result = await removeCompanionFromAttendance(String(args.companionId))
            if (!result.ok) {
                throw new Error(result.error ?? 'Could not remove companion')
            }
            return true
        },
    })
)
