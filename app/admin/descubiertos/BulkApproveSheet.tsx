'use client'

import { useDictionary } from '@/src/core/i18n/client'
import { BottomSheet } from '@/src/core/components/ui/BottomSheet'
import { FOCUS } from './discovered-styles'

interface BulkApproveSheetProps {
  open: boolean
  showsCount: number
  onClose: () => void
  onConfirm: () => void
}

export function BulkApproveSheet({ open, showsCount, onClose, onConfirm }: BulkApproveSheetProps) {
  const t = useDictionary().adminDiscovered

  return (
    <BottomSheet open={open} onClose={onClose} title={t.bulk.title}>
      <p className="mt-3 font-body text-sm text-ritual-bone">{t.bulk.body.replace('{count}', String(showsCount))}</p>
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className={`min-h-12 border border-ritual-bone font-body text-[15px] font-bold text-ritual-bone ${FOCUS}`}
        >
          {t.bulk.cancel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`min-h-12 bg-ritual-red font-body text-[15px] font-bold text-ritual-white ${FOCUS}`}
        >
          {t.bulk.confirm.replace('{count}', String(showsCount))}
        </button>
      </div>
    </BottomSheet>
  )
}
