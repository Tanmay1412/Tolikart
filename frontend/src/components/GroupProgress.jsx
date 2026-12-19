import { formatPrice } from '../utils/formatPrice.js'

// People joined, plus a bar that fills up towards the next price level.
function GroupProgress({ peopleJoined, priceLevels }) {
  // Levels go from largest to smallest group, so the last level that
  // hasn't been reached yet is the next one. It's undefined at the top level.
  const nextLevel = priceLevels.findLast((level) => level.people > peopleJoined)

  const percent = nextLevel ? (peopleJoined / nextLevel.people) * 100 : 100
  const peopleToGo = nextLevel ? nextLevel.people - peopleJoined : 0

  return (
    <div>
      <p className="font-semibold text-gray-900">{peopleJoined} people joined</p>

      <div
        role="progressbar"
        aria-label="Progress to the next price level"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        className="mt-2 h-3 overflow-hidden rounded-full bg-gray-200"
      >
        <div className="h-full rounded-full bg-emerald-600" style={{ width: `${percent}%` }} />
      </div>

      <p className="mt-2 text-sm text-gray-600">
        {nextLevel
          ? `${peopleToGo} more ${peopleToGo === 1 ? 'person' : 'people'} to reach ${formatPrice(nextLevel.price)}`
          : 'Lowest price reached'}
      </p>
    </div>
  )
}

export default GroupProgress
