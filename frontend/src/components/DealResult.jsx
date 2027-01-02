import { formatPrice } from '../utils/formatPrice.js'

// The final result of a closed deal. It never changes.
function DealResult({ deal }) {
  const { result, finalPrice, peopleJoined, priceLevels } = deal
  const people = `${peopleJoined} ${peopleJoined === 1 ? 'person' : 'people'}`

  if (result === 'cancelled') {
    // Levels go from largest to smallest group.
    const peopleNeeded = priceLevels[priceLevels.length - 1].people

    return (
      <div className="rounded-lg bg-mist p-4 text-sm text-ink">
        <p className="text-lg font-semibold text-ink">Final result: deal cancelled</p>
        <p className="mt-1">
          {people} joined, but the deal needed {peopleNeeded}. Everyone who paid gets a full refund,
          including shipping.
        </p>
      </div>
    )
  }

  return (
    <div
      className={`rounded-lg p-4 text-sm ${
        // Green only when the group really saved more.
        result === 'lower_price' ? 'bg-saving-soft text-saving' : 'bg-mist'
      }`}
    >
      <p className="text-lg font-semibold">Final result: {formatPrice(finalPrice)}</p>
      <p className="mt-1">
        {people} joined.{' '}
        {result === 'lower_price'
          ? 'The group reached a lower price, so everyone who paid more gets the difference back.'
          : 'The price stayed at the first group price, so there is nothing to refund.'}
      </p>
    </div>
  )
}

export default DealResult
