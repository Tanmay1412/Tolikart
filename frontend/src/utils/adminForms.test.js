import { describe, expect, it } from 'vitest'
import { paiseToRupees, rupeesToPaise, toDateTimeField } from './adminForms.js'

describe('rupeesToPaise', () => {
  it.each([
    ['800', 80000],
    [' 1,299 ', 129900],
    ['799.5', 79950],
    ['799.05', 79905],
    ['1.15', 115], // 1.15 * 100 would give 114.99999999999999
  ])('turns %s into %i paise', (text, paise) => {
    expect(rupeesToPaise(text)).toBe(paise)
  })

  it.each(['', 'abc', '-5', '1.234', '1e3', '.5', '₹800'])('refuses "%s"', (text) => {
    expect(rupeesToPaise(text)).toBeNull()
  })
})

describe('paiseToRupees', () => {
  it('gives text that turns back into the same amount', () => {
    expect(paiseToRupees(80000)).toBe('800')
    expect(paiseToRupees(79950)).toBe('799.50')
    expect(paiseToRupees(79905)).toBe('799.05')
    expect(rupeesToPaise(paiseToRupees(79905))).toBe(79905)
  })
})

describe('toDateTimeField', () => {
  it('uses the local time and reads back as the same moment', () => {
    const date = new Date(2027, 0, 5, 8, 3)

    expect(toDateTimeField(date)).toBe('2027-01-05T08:03')
    expect(new Date(toDateTimeField(date))).toEqual(date)
  })
})
