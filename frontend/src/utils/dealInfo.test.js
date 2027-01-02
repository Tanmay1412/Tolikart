import { describe, expect, it } from 'vitest'
import {
  findEndingElsewhere,
  findEndingSoon,
  findFeaturedDeal,
  getNextLevel,
  getPercentSaved,
} from './dealInfo.js'

// The example deal from CLAUDE.md. Prices are in paise.
const priceLevels = [
  { people: 50, price: 60000 },
  { people: 10, price: 80000 },
]

function makeDeal(changes) {
  return {
    id: 1,
    normalPrice: 100000,
    currentPrice: 80000,
    joinPrice: 80000,
    peopleJoined: 34,
    priceLevels,
    isOpen: true,
    stockLeft: 5,
    endsAt: 1000,
    ...changes,
  }
}

describe('getPercentSaved', () => {
  it('compares with the normal price', () => {
    expect(getPercentSaved(makeDeal({ joinPrice: 60000 }))).toBe(40)
  })

  it('rounds down', () => {
    // 20000 of 99900 is 20.02%, and 39800 of 99900 is 39.84%.
    expect(getPercentSaved(makeDeal({ normalPrice: 99900, joinPrice: 79900 }))).toBe(20)
    expect(getPercentSaved(makeDeal({ normalPrice: 99900, joinPrice: 60100 }))).toBe(39)
  })
})

describe('getNextLevel', () => {
  it('finds the next level at each limit', () => {
    expect(getNextLevel(makeDeal({ peopleJoined: 9 })).people).toBe(10)
    expect(getNextLevel(makeDeal({ peopleJoined: 10 })).people).toBe(50)
    expect(getNextLevel(makeDeal({ peopleJoined: 49 })).people).toBe(50)
    expect(getNextLevel(makeDeal({ peopleJoined: 50 }))).toBe(undefined)
  })
})

describe('findFeaturedDeal', () => {
  it('picks the deal that needs the fewest people', () => {
    const deals = [
      makeDeal({ id: 1, peopleJoined: 20 }),
      makeDeal({ id: 2, peopleJoined: 47 }),
      makeDeal({ id: 3, peopleJoined: 45 }),
    ]
    expect(findFeaturedDeal(deals).id).toBe(2)
  })

  it('picks the one that ends first when two need the same number', () => {
    const deals = [makeDeal({ id: 1, endsAt: 2000 }), makeDeal({ id: 2, endsAt: 1000 })]
    expect(findFeaturedDeal(deals).id).toBe(2)
  })

  it('skips deals that are not confirmed, sold out, ended or at the lowest price', () => {
    const deals = [
      makeDeal({ id: 1, peopleJoined: 9, currentPrice: null }),
      makeDeal({ id: 2, peopleJoined: 49, stockLeft: 0 }),
      makeDeal({ id: 3, peopleJoined: 49, isOpen: false }),
      makeDeal({ id: 4, peopleJoined: 112, currentPrice: 60000 }),
      makeDeal({ id: 5, peopleJoined: 11 }),
    ]
    expect(findFeaturedDeal(deals).id).toBe(5)
    expect(findFeaturedDeal(deals.slice(0, 4))).toBe(undefined)
  })
})

describe('findEndingSoon', () => {
  it('returns the soonest deals that can still be joined', () => {
    const deals = [
      makeDeal({ id: 1, endsAt: 3000 }),
      makeDeal({ id: 2, endsAt: 1000 }),
      makeDeal({ id: 3, endsAt: 500, stockLeft: 0 }),
      makeDeal({ id: 4, endsAt: 2000 }),
    ]
    expect(findEndingSoon(deals, 2).map((deal) => deal.id)).toEqual([2, 4])
  })
})

describe('findEndingElsewhere', () => {
  const deals = [
    makeDeal({ id: 1, category: 'Beauty', endsAt: 1000 }),
    makeDeal({ id: 2, category: 'Sports', endsAt: 3000 }),
    makeDeal({ id: 3, category: 'Fashion', endsAt: 2000 }),
  ]

  it('leaves out every category that is already on the page', () => {
    const ids = findEndingElsewhere(deals, [deals[0]], 4).map((deal) => deal.id)
    expect(ids).toEqual([3, 2])
  })

  it('looks everywhere when the page has no deals', () => {
    expect(findEndingElsewhere(deals, [], 2).map((deal) => deal.id)).toEqual([1, 3])
  })

  it('is empty when every category is already on the page', () => {
    expect(findEndingElsewhere(deals, deals, 4)).toEqual([])
  })
})
