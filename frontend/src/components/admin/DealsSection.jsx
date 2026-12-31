import { useState } from 'react'
import { Link } from 'react-router'
import { formatDate } from '../../utils/formatDate.js'
import { formatPrice } from '../../utils/formatPrice.js'
import DealForm from './DealForm.jsx'
import { mainButton } from './buttons.js'

function resultText({ result, finalPrice }) {
  if (!result) return 'Open'
  return result === 'cancelled' ? 'Cancelled' : `Closed at ${formatPrice(finalPrice)}`
}

function DealRow({ deal }) {
  return (
    <li>
      <Link
        to={`/admin/deals/${deal.id}`}
        className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-gray-200 bg-white p-4 hover:border-emerald-600"
      >
        <img src={deal.image} alt="" className="size-12 rounded-lg border border-gray-200" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-gray-900">
            {deal.name} <span className="font-normal text-gray-500">#{deal.id}</span>
          </p>
          <p className="text-sm text-gray-500">
            {deal.result ? 'Ended' : 'Ends'} {formatDate(deal.endsAt)}
          </p>
          <p className="text-sm text-gray-600">
            {deal.peopleJoined} people joined · {deal.paidOrders} paid{' '}
            {deal.paidOrders === 1 ? 'order' : 'orders'}
            {!deal.result && ` · ${deal.stockLeft} of ${deal.stock} left`}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-sm font-medium ${
            deal.result === 'cancelled'
              ? 'bg-gray-100 text-gray-600'
              : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {resultText(deal)}
        </span>
      </Link>
    </li>
  )
}

function DealsSection({ deals, products, onChanged }) {
  const [isAdding, setIsAdding] = useState(false)

  const openDeals = deals.filter((deal) => !deal.result)
  const closedDeals = deals.filter((deal) => deal.result)
  const freeProducts = products.filter((product) => product.openDealId === null)

  return (
    <div className="space-y-4">
      {isAdding && freeProducts.length > 0 ? (
        <DealForm
          products={freeProducts}
          onCancel={() => setIsAdding(false)}
          onSaved={() => {
            setIsAdding(false)
            onChanged()
          }}
        />
      ) : freeProducts.length > 0 ? (
        <button type="button" onClick={() => setIsAdding(true)} className={mainButton}>
          New deal
        </button>
      ) : (
        <p className="text-sm text-gray-600">
          Every product already has an open deal. To create another deal,{' '}
          <Link to="/admin/products" className="font-medium text-emerald-600 hover:underline">
            add a product
          </Link>{' '}
          first.
        </p>
      )}

      <h3 className="font-semibold text-gray-900">Open deals ({openDeals.length})</h3>
      <ul className="space-y-3">
        {openDeals.map((deal) => (
          <DealRow key={deal.id} deal={deal} />
        ))}
      </ul>

      <h3 className="pt-2 font-semibold text-gray-900">Closed deals ({closedDeals.length})</h3>
      {closedDeals.length === 0 && <p className="text-sm text-gray-500">None yet.</p>}
      <ul className="space-y-3">
        {closedDeals.map((deal) => (
          <DealRow key={deal.id} deal={deal} />
        ))}
      </ul>
    </div>
  )
}

export default DealsSection
