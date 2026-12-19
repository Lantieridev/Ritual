import { builder } from './builder'
import { MutationResultRef, toMutationResult } from './shared'
import {
    getGoogleCalendarStatus,
    disconnectGoogleCalendar,
    syncEventToGoogleCalendar,
} from '@/src/domains/google-calendar/service'

builder.queryField('googleCalendarStatus', (t) =>
    t.field({
        type: 'Boolean',
        description: 'True if the current user has connected Google Calendar.',
        resolve: async () => getGoogleCalendarStatus(),
    })
)

builder.mutationField('disconnectGoogleCalendar', (t) =>
    t.field({
        type: MutationResultRef,
        resolve: async () => toMutationResult(await disconnectGoogleCalendar()),
    })
)

builder.mutationField('syncEventToGoogleCalendar', (t) =>
    t.field({
        type: MutationResultRef,
        args: {
            eventId: t.arg.id({ required: true }),
        },
        resolve: async (_root, args) =>
            toMutationResult(await syncEventToGoogleCalendar(String(args.eventId))),
    })
)
