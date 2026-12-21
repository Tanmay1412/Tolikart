import { describe, expect, it } from 'vitest'
import { getTimeLeft } from './getTimeLeft.js'

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE

// A fixed "now", so the tests don't depend on the real clock.
const now = Date.UTC(2026, 11, 21, 12, 0, 0)

describe('getTimeLeft', () => {
  it('splits exactly 1h 2m 5s into hours, minutes and seconds', () => {
    const endsAt = now + 1 * HOUR + 2 * MINUTE + 5 * SECOND

    expect(getTimeLeft(endsAt, now)).toEqual({ hours: 1, minutes: 2, seconds: 5 })
  })

  it('works for less than a minute', () => {
    expect(getTimeLeft(now + 45 * SECOND, now)).toEqual({ hours: 0, minutes: 0, seconds: 45 })
  })

  it('returns null when exactly zero time is left', () => {
    expect(getTimeLeft(now, now)).toBe(null)
  })

  it('returns null when the deal has already ended', () => {
    expect(getTimeLeft(now - 5 * MINUTE, now)).toBe(null)
  })
})
