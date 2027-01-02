import { getNextLevel } from '../utils/dealInfo.js'
import { formatPrice } from '../utils/formatPrice.js'
import GroupBeads from './GroupBeads.jsx'

// How many people joined, and how many more the next price needs.
// isLarge is for the deal page and the featured deal. Cards use the small one.
function GroupProgress({ deal, isLarge = false }) {
  const { peopleJoined } = deal
  const nextLevel = getNextLevel(deal)

  const percent = nextLevel ? (peopleJoined / nextLevel.people) * 100 : 100
  const peopleToGo = nextLevel ? nextLevel.people - peopleJoined : 0

  return (
    <div className={isLarge ? 'space-y-2.5' : 'space-y-1.5 text-sm'}>
      <GroupBeads percent={percent} size={isLarge ? 'size-4' : undefined} />
      <div className={isLarge ? 'flex flex-wrap justify-between gap-x-4' : 'leading-snug'}>
        <p>
          {!nextLevel ? (
            <strong className="font-semibold">Lowest price reached</strong>
          ) : (
            <>
              <strong className="font-semibold">{peopleToGo} more</strong>{' '}
              {/* Below the first level, the group isn't big enough for any price yet. */}
              {deal.currentPrice === null
                ? `to unlock ${formatPrice(nextLevel.price)}`
                : `for ${formatPrice(nextLevel.price)}`}
            </>
          )}
        </p>
        <p className="text-ink-soft">{peopleJoined} joined</p>
      </div>
    </div>
  )
}

export default GroupProgress
