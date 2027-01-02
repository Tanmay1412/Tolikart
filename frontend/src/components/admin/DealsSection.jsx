import { useState } from 'react'
import { Link } from 'react-router'
import { formatDate } from '../../utils/formatDate.js'
import { formatPrice } from '../../utils/formatPrice.js'
import DealForm from './DealForm.jsx'
import { mainButton, textLink } from '../../utils/buttons.js'
import { productImage } from '../../utils/productImage.js'

function resultText({ result, finalPrice }) {
  if (!result) return 'Open'
  return result === 'cancelled' ? 'Cancelled' : `Closed at ${formatPrice(finalPrice)}`
}

function DealRow({ deal }) {
  return (
    <li>
      <Link
        to={`/admin/deals/${deal.id}`}
        className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line p-4 hover:border-ink"
      >
        <img src={productImage(deal.image)} alt="" className="size-12 rounded-lg bg-mist object-cover" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">
            {deal.name} <span className="font-normal text-ink-soft">#{deal.id}</span>
          </p>
          <p className="text-sm text-ink-soft">
            {deal.result ? 'Ended' : 'Ends'} {formatDate(deal.endsAt)}
          </p>
          <p className="text-sm text-ink-soft">
            {deal.peopleJoined} people joined · {deal.paidOrders} paid{' '}
            {deal.paidOrders === 1 ? 'order' : 'orders'}
            {!deal.result && ` · ${deal.stockLeft} of ${deal.stock} left`}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-sm font-medium ${
            deal.result === 'cancelled'
              ? 'bg-mist text-ink-soft'
              : 'bg-marigold-soft text-ink'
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
        <p className="text-sm text-ink-soft">
          Every product already has an open deal. To create another deal,{' '}
          <Link to="/admin/products" className={textLink}>
            add a product
          </Link>{' '}
          first.
        </p>
      )}

      <h2 className="font-semibold text-ink">Open deals ({openDeals.length})</h2>
      <ul className="space-y-3">
        {openDeals.map((deal) => (
          <DealRow key={deal.id} deal={deal} />
        ))}
      </ul>

      <h2 className="pt-2 font-semibold text-ink">Closed deals ({closedDeals.length})</h2>
      {closedDeals.length === 0 && <p className="text-sm text-ink-soft">None yet.</p>}
      <ul className="space-y-3">
        {closedDeals.map((deal) => (
          <DealRow key={deal.id} deal={deal} />
        ))}
      </ul>
    </div>
  )
}

export default DealsSection
