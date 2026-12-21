import { describe, expect, it } from 'vitest'
import { getGroupPrice } from './getGroupPrice.js'

// The example deal from CLAUDE.md: ₹800 from 10 people, ₹600 from 50 people.
// Prices are in paise. Largest group first, the order the backend sends.
const priceLevels = [
  { people: 50, price: 60000 },
  { people: 10, price: 80000 },
]

describe('getGroupPrice', () => {
  it('returns null below the first level', () => {
    expect(getGroupPrice(9, priceLevels)).toBe(null)
  })

  it('returns the first group price at exactly 10 people', () => {
    expect(getGroupPrice(10, priceLevels)).toBe(80000)
  })

  it('still returns the first group price at 49 people', () => {
    expect(getGroupPrice(49, priceLevels)).toBe(80000)
  })

  it('drops to the lower price at exactly 50 people', () => {
    expect(getGroupPrice(50, priceLevels)).toBe(60000)
  })

  it('keeps the lower price above 50 people', () => {
    expect(getGroupPrice(120, priceLevels)).toBe(60000)
  })

  it('gives the same answers when the levels come smallest group first', () => {
    const smallestFirst = [
      { people: 10, price: 80000 },
      { people: 50, price: 60000 },
    ]

    expect(getGroupPrice(9, smallestFirst)).toBe(null)
    expect(getGroupPrice(10, smallestFirst)).toBe(80000)
    expect(getGroupPrice(49, smallestFirst)).toBe(80000)
    expect(getGroupPrice(50, smallestFirst)).toBe(60000)
    expect(getGroupPrice(120, smallestFirst)).toBe(60000)
  })
})
