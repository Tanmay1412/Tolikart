import { Link } from 'react-router'
import { mainButton } from '../utils/buttons.js'
import { getNextLevel, getPercentSaved } from '../utils/dealInfo.js'
import { formatPrice } from '../utils/formatPrice.js'
import { productImage } from '../utils/productImage.js'
import Countdown from './Countdown.jsx'
import GroupBeads from './GroupBeads.jsx'

// The large deal on the home page: the one closest to its next price drop.
function FeaturedDeal({ deal }) {
  const nextLevel = getNextLevel(deal)
  const peopleToGo = nextLevel.people - deal.peopleJoined

  return (
    <section
      aria-labelledby="featured-title"
      className="grid overflow-hidden rounded-2xl bg-marigold-soft md:grid-cols-[minmax(0,26rem)_1fr]"
    >
      <img
        src={productImage(deal.image)}
        alt={deal.name}
        width="800"
        height="800"
        fetchPriority="high"
        // Photos are square, and so is this box, so the whole product shows.
        className="aspect-square w-full"
      />

      <div className="flex flex-col justify-center gap-5 p-5 md:p-10">
        <div>
          <p className="font-medium">{deal.name}</p>
          <h2 id="featured-title" className="mt-1 text-3xl font-bold text-balance md:text-5xl">
            {peopleToGo} more {peopleToGo === 1 ? 'person' : 'people'} and it drops to{' '}
            {formatPrice(nextLevel.price)}
          </h2>
        </div>

        <p className="flex flex-wrap items-baseline gap-x-3">
          <span className="text-2xl font-semibold">{formatPrice(deal.joinPrice)} now</span>
          <s className="text-ink-soft">{formatPrice(deal.normalPrice)}</s>
          <span className="font-semibold text-saving">{getPercentSaved(deal)}% saved</span>
        </p>

        <div className="space-y-2.5">
          <GroupBeads percent={(deal.peopleJoined / nextLevel.people) * 100} size="size-4" />
          <p>Join now. If the price drops later, you get the difference back.</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link to={`/deals/${deal.id}`} className={`text-lg ${mainButton}`}>
            See this deal
          </Link>
          <Countdown endsAt={deal.endsAt} />
        </div>
      </div>
    </section>
  )
}

export default FeaturedDeal
