import { describe, it, expect, vi } from 'vitest'
import { createAmbientPlayer } from './wrapped-audio'

function fakeContext() {
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn() })
  const node = () => ({ connect: vi.fn() })
  const ctx = {
    currentTime: 0,
    destination: {},
    state: 'suspended',
    resume: vi.fn(async () => { ctx.state = 'running' }),
    suspend: vi.fn(async () => { ctx.state = 'suspended' }),
    close: vi.fn(async () => {}),
    createGain: vi.fn(() => ({ ...node(), gain: param() })),
    createBiquadFilter: vi.fn(() => ({ ...node(), type: '', frequency: param() })),
    createOscillator: vi.fn(() => ({ ...node(), type: '', frequency: param(), detune: param(), start: vi.fn(), stop: vi.fn() })),
  }
  return ctx
}

describe('createAmbientPlayer', () => {
  it('creates nothing until start is called (never autoplays)', () => {
    const factory = vi.fn(() => fakeContext())
    const player = createAmbientPlayer(factory)
    expect(factory).not.toHaveBeenCalled()
    expect(player.playing).toBe(false)
  })

  it('starts on demand, resuming the context, and stops again', async () => {
    vi.useFakeTimers()
    const ctx = fakeContext()
    const player = createAmbientPlayer(() => ctx)
    await player.start()
    expect(ctx.resume).toHaveBeenCalled()
    expect(player.playing).toBe(true)
    player.stop()
    expect(player.playing).toBe(false)
    await vi.advanceTimersByTimeAsync(2000)
    expect(ctx.suspend).toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('reuses the same context when toggled on again', async () => {
    const factory = vi.fn(() => fakeContext())
    const player = createAmbientPlayer(factory)
    await player.start()
    player.stop()
    await player.start()
    expect(factory).toHaveBeenCalledTimes(1)
  })

  it('stays silent when Web Audio is unavailable', async () => {
    const player = createAmbientPlayer(() => null)
    await player.start()
    expect(player.playing).toBe(false)
  })

  it('dispose closes the context', async () => {
    const ctx = fakeContext()
    const player = createAmbientPlayer(() => ctx)
    await player.start()
    player.dispose()
    expect(ctx.close).toHaveBeenCalled()
    expect(player.playing).toBe(false)
  })
})
