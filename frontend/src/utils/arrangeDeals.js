import { getPercentSaved, getShownPrice } from './dealInfo.js'

// The choices in the sorting menu. The key is what appears in the address.
export const SORTS = {
  ending: { label: 'Ending soon', compare: (a, b) => a.endsAt - b.endsAt },
  'price-low': {
    label: 'Price: low to high',
    compare: (a, b) => getShownPrice(a) - getShownPrice(b),
  },
  'price-high': {
    label: 'Price: high to low',
    compare: (a, b) => getShownPrice(b) - getShownPrice(a),
  },
  saving: {
    label: 'Biggest saving',
    compare: (a, b) => getPercentSaved(b) - getPercentSaved(a),
  },
  people: { label: 'Most people joined', compare: (a, b) => b.peopleJoined - a.peopleJoined },
}

// The choices in the price filter, in paise. min is included and max is not.
export const PRICE_RANGES = {
  any: { label: 'Any price', min: 0, max: Infinity },
  'under-500': { label: 'Under ₹500', min: 0, max: 50000 },
  '500-1000': { label: '₹500 to ₹1,000', min: 50000, max: 100000 },
  '1000-2000': { label: '₹1,000 to ₹2,000', min: 100000, max: 200000 },
  'over-2000': { label: '₹2,000 and over', min: 200000, max: Infinity },
}

// The address can hold anything, so fall back to the first choice.
export function readChoice(choices, key) {
  return Object.hasOwn(choices, key ?? '') ? key : Object.keys(choices)[0]
}

// Keeps the deals in the price range and sorts them, without changing the list it's given.
export function arrangeDeals(deals, sort, price) {
  const { min, max } = PRICE_RANGES[price]

  return deals
    .filter((deal) => getShownPrice(deal) >= min && getShownPrice(deal) < max)
    .toSorted(SORTS[sort].compare)
}
