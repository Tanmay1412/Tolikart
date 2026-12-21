import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import Countdown from '../components/Countdown.jsx'
import DealNotFound from '../components/DealNotFound.jsx'
import GroupProgress from '../components/GroupProgress.jsx'
import PriceLevels from '../components/PriceLevels.jsx'
import { getDeal } from '../api/deals.js'
import { formatPrice } from '../utils/formatPrice.js'
import { getGroupPrice } from '../utils/getGroupPrice.js'

function DealPage() {
  // For the URL /deals/3, useParams() returns { id: '3' }.
  const { id } = useParams()

  // Deal ids are whole numbers. For /deals/abc the backend answers 422, not
  // 404, so catch that here and show "Deal not found" without asking it.
  const isValidId = /^\d+$/.test(id)

  // The answer from the backend, saved with the id it belongs to:
  // { id, deal, error }. deal is null when the deal doesn't exist (404).
  const [result, setResult] = useState(null)

  // Still loading if we have no answer yet, or only an answer for a different
  // id (the user moved to another deal). Working this out from `result` means
  // the effect doesn't have to reset any state itself.
  const isLoading = result === null || result.id !== id

  // Start at the top, even if the product list was scrolled down.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [id])

  // Load the deal when the page opens, and again if the id in the URL changes.
  // (Hooks must always run in the same order, so they all come before any
  // early `return` below. That's why the id check is repeated in here.)
  useEffect(() => {
    if (!isValidId) return

    // Ignore an answer that arrives after the user has moved to another deal.
    let ignore = false

    getDeal(id)
      .then((loadedDeal) => {
        if (!ignore) setResult({ id, deal: loadedDeal, error: null })
      })
      .catch((loadError) => {
        if (!ignore) setResult({ id, deal: null, error: loadError.message })
      })

    return () => {
      ignore = true
    }
  }, [id, isValidId])

  if (!isValidId) {
    return <DealNotFound />
  }

  if (isLoading) {
    return <p className="mt-10 text-center text-gray-500">Loading deal…</p>
  }

  const { deal, error } = result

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

  // Temporary: the backend will send the current price later.
  const currentPrice = getGroupPrice(peopleJoined, priceLevels)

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
            {currentPrice === null ? (
              <p className="text-lg font-bold text-emerald-600">
                {peopleNeeded} more {peopleNeeded === 1 ? 'person' : 'people'} needed to unlock the
                group price
              </p>
            ) : (
              <>
                <p className="text-3xl font-bold text-emerald-600">{formatPrice(currentPrice)}</p>
                <p className="text-sm text-gray-500">Current group price</p>
              </>
            )}
          </div>

          <Countdown endsAt={endsAt} />
          <GroupProgress peopleJoined={peopleJoined} priceLevels={priceLevels} />
          <PriceLevels priceLevels={priceLevels} currentPrice={currentPrice} />

          <div>
            <button
              type="button"
              disabled
              className="w-full cursor-not-allowed rounded-lg bg-gray-300 px-4 py-3 font-semibold text-gray-600"
            >
              Join deal
            </button>
            <p className="mt-2 text-center text-sm text-gray-500">Coming soon</p>
          </div>
        </div>
      </div>
    </>
  )
}

export default DealPage
