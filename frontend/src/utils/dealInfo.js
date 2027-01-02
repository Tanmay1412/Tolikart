// Small answers about a deal, for showing it. Every price comes from the backend.

// 249900 normally, 149900 now -> 40. Rounded down, so it never promises too much.
export function getPercentSaved(deal) {
  return Math.floor(((deal.normalPrice - deal.joinPrice) / deal.normalPrice) * 100)
}

// The next level the group can reach, or undefined at the lowest price.
// Levels go from largest to smallest group, so it's the last one not reached yet.
export function getNextLevel({ peopleJoined, priceLevels }) {
  return priceLevels.findLast((level) => level.people > peopleJoined)
}

function canJoin(deal) {
  return deal.isOpen && deal.stockLeft > 0
}

// The deal closest to its next price drop: the fewest people still needed.
// If two need the same number, the one that ends first wins.
// Returns undefined if no deal can drop any further.
export function findFeaturedDeal(deals) {
  const peopleNeeded = (deal) => getNextLevel(deal).people - deal.peopleJoined

  return deals
    .filter(
      (deal) =>
        // Below the first level the next step confirms the deal. It isn't a price drop.
        canJoin(deal) && deal.currentPrice !== null && getNextLevel(deal),
    )
    .toSorted((a, b) => peopleNeeded(a) - peopleNeeded(b) || a.endsAt - b.endsAt)[0]
}

// Deals ending soon from categories that aren't among the shown deals.
export function findEndingElsewhere(deals, shownDeals, count) {
  const shownCategories = new Set(shownDeals.map((deal) => deal.category))
  return findEndingSoon(
    deals.filter((deal) => !shownCategories.has(deal.category)),
    count,
  )
}

// The deals with the least time left, soonest first.
export function findEndingSoon(deals, count) {
  return deals
    .filter(canJoin)
    .toSorted((a, b) => a.endsAt - b.endsAt)
    .slice(0, count)
}
