/**
 * Returned by insertExpense when there is no session. Lives in its own
 * module (no server imports) so the offline sync client can tell "sign in
 * again" apart from a validation error without importing service.ts.
 */
export const EXPENSES_AUTH_REQUIRED_MESSAGE = 'Iniciá sesión para registrar gastos.'

/**
 * Returned by insertExpense when a duplicate-check lookup fails transiently
 * (connection/timeout), so the offline sync client keeps the entry pending
 * instead of marking it permanently failed.
 */
export const EXPENSES_TRANSIENT_ERROR_MESSAGE =
  'No se pudo verificar el gasto en el servidor. Reintentando más tarde.'
