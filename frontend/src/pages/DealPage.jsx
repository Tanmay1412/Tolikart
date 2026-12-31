import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import Countdown from '../components/Countdown.jsx'
import DealNotFound from '../components/DealNotFound.jsx'
import DealResult from '../components/DealResult.jsx'
import GroupProgress from '../components/GroupProgress.jsx'
import PriceLevels from '../components/PriceLevels.jsx'
import { useDeal } from '../hooks/useDeal.js'
import { formatPrice } from '../utils/formatPrice.js'
import { getGroupPrice } from '../utils/getGroupPrice.js'

const REFRESH_EVERY = 10000 // 10 seconds

function DealPage() {
  // For the URL /deals/3, useParams() returns { id: '3' }.
  const { id } = useParams()

  const { isLoading, deal, error } = useDeal(id, REFRESH_EVERY)

  // Start at the top, even if the product list was scrolled down.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [id])

  if (isLoading) {
    return <p className="mt-10 text-center text-gray-500">Loading deal…</p>
  }

  if (error) {
    return (
      <div className="mt-10 text-center">
        <p className="font-semibold text-red-600">Something went wrong: {error}</p>
        <Link to="/" className="mt-4 inline-block font-medium text-emerald-600 hover:underline">
          ← Back to all deals
        </Link>
      </div>
    )
  }

  if (!deal) {
    return <DealNotFound />
  }

  const { name, category, image, normalPrice, peopleJoined, priceLevels, endsAt } = deal
  const { isOpen, stockLeft, firstGroupPrice, shippingPrice, result, finalPrice } = deal

  // Temporary: the backend will send the current price later.
  // A closed deal already has its final price from the backend.
  const currentPrice = result ? finalPrice : getGroupPrice(peopleJoined, priceLevels)

  // Levels go from largest to smallest group, so the last one is the first to unlock.
  const firstLevel = priceLevels[priceLevels.length - 1]
  const peopleNeeded = firstLevel.people - peopleJoined

  return (
    <>
      <Link to="/" className="text-sm font-medium text-emerald-600 hover:underline">
        ← Back to all deals
      </Link>

      <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 md:items-start md:gap-8">
        <img
          src={image}
          alt={name}
          className="aspect-square w-full rounded-xl border border-gray-200 bg-white object-cover"
        />

        <div className="space-y-6 rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
          <div>
            <p className="text-xs uppercase tracking-wide text-gray-500">{category}</p>
            <h2 className="mt-1 text-2xl font-semibold text-gray-900">{name}</h2>

            <p className="mt-3 text-sm text-gray-400 line-through">{formatPrice(normalPrice)}</p>
            {result === 'cancelled' ? (
              <p className="text-lg font-bold text-gray-700">Deal cancelled</p>
            ) : currentPrice === null ? (
              <p className="text-lg font-bold text-emerald-600">
                {peopleNeeded} more {peopleNeeded === 1 ? 'person' : 'people'} needed to unlock the
                group price
              </p>
            ) : (
              <>
                <p className="text-3xl font-bold text-emerald-600">{formatPrice(currentPrice)}</p>
                <p className="text-sm text-gray-500">
                  {result ? 'Final price' : 'Current group price'}
                </p>
              </>
            )}
          </div>

          <Countdown endsAt={endsAt} />
          {result ? (
            <DealResult deal={deal} />
          ) : (
            <GroupProgress peopleJoined={peopleJoined} priceLevels={priceLevels} />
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
                className="block w-full rounded-lg bg-emerald-600 px-4 py-3 text-center font-semibold text-white hover:bg-emerald-700"
              >
                Join deal for {formatPrice(firstGroupPrice)}
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="w-full cursor-not-allowed rounded-lg bg-gray-300 px-4 py-3 font-semibold text-gray-600"
              >
                {isOpen ? 'Sold out' : 'Deal ended'}
              </button>
            )}
            {isOpen && stockLeft > 0 && (
              <p className="mt-2 text-center text-sm text-gray-500">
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
