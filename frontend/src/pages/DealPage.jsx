import { Link, useParams } from 'react-router'
import Countdown from '../components/Countdown.jsx'
import NotFound from '../components/NotFound.jsx'
import DealResult from '../components/DealResult.jsx'
import GroupProgress from '../components/GroupProgress.jsx'
import PriceLevels from '../components/PriceLevels.jsx'
import { SkeletonDeal } from '../components/Skeletons.jsx'
import { useDeal } from '../hooks/useDeal.js'
import { mainButton, textLink } from '../utils/buttons.js'
import { CATEGORIES } from '../utils/categories.js'
import { getPercentSaved } from '../utils/dealInfo.js'
import { formatPrice } from '../utils/formatPrice.js'
import { productImage } from '../utils/productImage.js'

const REFRESH_EVERY = 10000 // 10 seconds

function DealPage() {
  // For the URL /deals/3, useParams() returns { id: '3' }.
  const { id } = useParams()

  const { isLoading, deal, error } = useDeal(id, REFRESH_EVERY)

  if (isLoading) {
    return <SkeletonDeal />
  }

  if (error) {
    return (
      <div className="mt-10 text-center">
        <p className="font-semibold text-red-600">Something went wrong: {error}</p>
        <Link to="/" className={`mt-4 inline-block ${textLink}`}>
          ← Back to all deals
        </Link>
      </div>
    )
  }

  if (!deal) {
    return (
      <NotFound title="Deal not found" text="This deal doesn't exist. Please check the link." />
    )
  }

  const { name, category, image, normalPrice, peopleJoined, priceLevels, endsAt } = deal
  const { isOpen, stockLeft, firstGroupPrice, shippingPrice, result, currentPrice } = deal
  // Older closed deals can have a category that no longer has a page.
  const categoryPage = CATEGORIES.find((one) => one.name === category)

  // Levels go from largest to smallest group, so the last one is the first to unlock.
  const firstLevel = priceLevels[priceLevels.length - 1]
  const peopleNeeded = firstLevel.people - peopleJoined

  return (
    <>
      <title>{`${name} | Tolikart`}</title>
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap gap-2 text-sm text-ink-soft">
          <li>
            <Link to="/" className={textLink}>
              Home
            </Link>{' '}
            /
          </li>
          <li>
            {categoryPage ? (
              <Link to={`/category/${categoryPage.slug}`} className={textLink}>
                {category}
              </Link>
            ) : (
              category
            )}
          </li>
        </ol>
      </nav>

      <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 md:items-start md:gap-8">
        <img
          src={productImage(image)}
          alt={name}
          width="800"
          height="800"
          className="aspect-square w-full rounded-2xl bg-mist object-cover"
        />

        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold md:text-4xl">{name}</h1>

            <p className="mt-3 text-ink-soft">
              Normal price <s>{formatPrice(normalPrice)}</s>
            </p>
            {result === 'cancelled' ? (
              <p className="text-lg font-semibold">Deal cancelled</p>
            ) : currentPrice === null ? (
              <p className="text-lg font-semibold">
                {peopleNeeded} more {peopleNeeded === 1 ? 'person' : 'people'} needed to unlock the
                group price
              </p>
            ) : (
              <>
                <p className="flex flex-wrap items-baseline gap-x-3">
                  <span className="text-3xl font-semibold">{formatPrice(currentPrice)}</span>
                  <span className="font-semibold text-saving">{getPercentSaved(deal)}% saved</span>
                </p>
                <p className="text-sm text-ink-soft">
                  {result ? 'Final price' : 'Current group price'}
                </p>
              </>
            )}
          </div>

          <Countdown endsAt={endsAt} />
          {result ? (
            <DealResult deal={deal} />
          ) : (
            <GroupProgress deal={deal} isLarge />
          )}
          <PriceLevels
            priceLevels={priceLevels}
            currentPrice={currentPrice}
            activeLabel={result ? 'final' : 'current'}
          />

          <div>
            {isOpen && stockLeft > 0 ? (
              <Link
                to={`/deals/${id}/checkout`}
                className={`w-full text-lg ${mainButton}`}
              >
                Join deal for {formatPrice(firstGroupPrice)}
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className={`w-full text-lg ${mainButton}`}
              >
                {isOpen ? 'Sold out' : 'Deal ended'}
              </button>
            )}
            {isOpen && stockLeft > 0 && (
              <p className="mt-2 text-center text-sm text-ink-soft">
                {stockLeft} left in stock · plus {formatPrice(shippingPrice)} shipping
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

export default DealPage
