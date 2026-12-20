import { FormField, StarRating, inputClass } from '@/src/core/components/ui'
import { EXPENSE_CATEGORIES } from '@/src/domains/expenses/categories'

interface WentFieldsProps {
  rating: number
  onRatingChange: (value: number) => void
  review: string
  onReviewChange: (value: string) => void
  expenseAmount: string
  onExpenseAmountChange: (value: string) => void
  expenseCategory: string
  onExpenseCategoryChange: (value: string) => void
}

/** "Ya fui" fields: only shown when adding a show, never when editing it. */
export function WentFields({
  rating,
  onRatingChange,
  review,
  onReviewChange,
  expenseAmount,
  onExpenseAmountChange,
  expenseCategory,
  onExpenseCategoryChange,
}: WentFieldsProps) {
  return (
    <>
      <FormField label="¿Ya fuiste? Puntaje" id="rating" hint="Opcional — dejalo en blanco si todavía no pasó.">
        <StarRating value={rating} onChange={onRatingChange} size="xl" ariaLabel="Puntaje del show" />
      </FormField>
      {rating > 0 && (
        <FormField label="Reseña" id="review">
          <textarea
            id="review"
            value={review}
            onChange={(e) => onReviewChange(e.target.value)}
            placeholder="¿Cómo estuvo el show?"
            rows={3}
            className={`${inputClass} font-body italic resize-none`}
          />
        </FormField>
      )}
      <FormField label="Gasto de la noche" id="expense-amount" hint="Opcional — entrada, viaje, lo que sea.">
        <div className="flex gap-2">
          <input
            id="expense-amount"
            type="number"
            min="0"
            step="1"
            value={expenseAmount}
            onChange={(e) => onExpenseAmountChange(e.target.value)}
            placeholder="$0"
            className={`${inputClass} flex-1`}
          />
          <select
            aria-label="Categoría del gasto"
            value={expenseCategory}
            onChange={(e) => onExpenseCategoryChange(e.target.value)}
            className={`${inputClass} w-40`}
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c.name} value={c.name}>{c.icon} {c.name}</option>
            ))}
          </select>
        </div>
      </FormField>
    </>
  )
}
