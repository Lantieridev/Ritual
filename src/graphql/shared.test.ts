import { describe, expect, it } from 'vitest'
import { toMutationResult } from './shared'

describe('toMutationResult', () => {
  it('returns success: true when there is no error', () => {
    expect(toMutationResult({})).toEqual({
      success: true,
      error: undefined,
      errorCode: undefined,
    })
  })

  it('preserves explicit errorCode when provided', () => {
    expect(toMutationResult({ error: 'Campo inválido', errorCode: 'VALIDATION' })).toEqual({
      success: false,
      error: 'Campo inválido',
      errorCode: 'VALIDATION',
    })
  })

  it('defaults errorCode to SERVER_ERROR when error is present without errorCode', () => {
    expect(toMutationResult({ error: 'Fallo inesperado' })).toEqual({
      success: false,
      error: 'Fallo inesperado',
      errorCode: 'SERVER_ERROR',
    })
  })
})
