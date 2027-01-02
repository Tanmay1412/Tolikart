import { describe, expect, it } from 'vitest'
import { arrangeDeals, PRICE_RANGES, readChoice, SORTS } from './arrangeDeals.js'

// Only the fields that sorting and filtering look at. Prices are in paise.
const deals = [
  { id: 1, normalPrice: 100000, currentPrice: 50000, endsAt: 3, peopleJoined: 20 },
  { id: 2, normalPrice: 60000, currentPrice: 49900, endsAt: 1, peopleJoined: 90 },
  { id: 3, normalPrice: 300000, currentPrice: 200000, endsAt: 2, peopleJoined: 50 },
  // Below its first level, so the first group price counts.
  {
    id: 4,
    normalPrice: 200000,
    currentPrice: null,
    firstGroupPrice: 100000,
    endsAt: 4,
    peopleJoined: 5,
  },
]

const ids = (list) => list.map((deal) => deal.id)

describe('arrangeDeals', () => {
  it.each([
    ['ending', [2, 3, 1, 4]],
    ['price-low', [2, 1, 4, 3]],
    ['price-high', [3, 4, 1, 2]],
    ['saving', [1, 4, 3, 2]],
    ['people', [2, 3, 1, 4]],
  ])('sorts by %s', (sort, expected) => {
    expect(ids(arrangeDeals(deals, sort, 'any'))).toEqual(expected)
  })

  it.each([
    ['under-500', [2]],
    ['500-1000', [1]],
    ['1000-2000', [4]],
    ['over-2000', [3]],
  ])('puts each price in one range: %s', (price, expected) => {
    expect(ids(arrangeDeals(deals, 'ending', price))).toEqual(expected)
  })

  it('does not change the original list', () => {
    arrangeDeals(deals, 'price-high', 'any')
    expect(ids(deals)).toEqual([1, 2, 3, 4])
  })
})

describe('readChoice', () => {
  it('keeps a known choice and replaces anything else with the first', () => {
    expect(readChoice(SORTS, 'saving')).toBe('saving')
    expect(readChoice(SORTS, null)).toBe('ending')
    expect(readChoice(PRICE_RANGES, 'toString')).toBe('any')
  })
})
