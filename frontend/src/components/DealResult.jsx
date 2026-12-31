import { formatPrice } from '../utils/formatPrice.js'

// The final result of a closed deal. It never changes.
function DealResult({ deal }) {
  const { result, finalPrice, peopleJoined, priceLevels } = deal
  const people = `${peopleJoined} ${peopleJoined === 1 ? 'person' : 'people'}`

  if (result === 'cancelled') {
    // Levels go from largest to smallest group.
    const peopleNeeded = priceLevels[priceLevels.length - 1].people

    return (
      <div className="rounded-lg bg-gray-100 p-4 text-sm text-gray-700">
        <p className="text-lg font-semibold text-gray-900">Final result: deal cancelled</p>
        <p className="mt-1">
          {people} joined, but the deal needed {peopleNeeded}. Everyone who paid gets a full refund,
          including shipping.
        </p>
      </div>
    )
  }

  return (
    <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900">
      <p className="text-lg font-semibold">Final result: {formatPrice(finalPrice)}</p>
      <p className="mt-1">
        {people} joined.{' '}
        {result === 'lower_price'
          ? 'The group reached a lower price, so everyone who paid gets the difference back.'
          : 'The price stayed at the first group price, so there is nothing to refund.'}
      </p>
    </div>
  )
}

export default DealResult
