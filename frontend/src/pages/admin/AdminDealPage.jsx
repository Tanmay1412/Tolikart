import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { getAnyDeal, getDealOrders } from '../../api/admin.js'
import AdminOrder from '../../components/admin/AdminOrder.jsx'
import DealForm from '../../components/admin/DealForm.jsx'
import { plainButton } from '../../components/admin/buttons.js'
import DealResult from '../../components/DealResult.jsx'
import PriceLevels from '../../components/PriceLevels.jsx'
import { formatDate } from '../../utils/formatDate.js'
import { formatPrice } from '../../utils/formatPrice.js'

// Why a deal can't be changed, or null if it can.
function readOnlyReason(deal) {
  if (deal.canEdit) return null
  return deal.isOpen
    ? "This deal has orders, so its prices, stock and end time can't be changed."
    : 'This deal has ended, so it is read-only.'
}

function AdminDealPage() {
  const { id } = useParams()
  // { deal, orders }, or null while loading.
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [isEditing, setIsEditing] = useState(false)

  useEffect(() => {
    // Ignore an answer that arrives after the page has closed.
    let ignore = false

    Promise.all([getAnyDeal(id), getDealOrders(id)])
      .then(([deal, orders]) => {
        if (!ignore) setData({ deal, orders })
      })
      .catch((loadError) => {
        if (!ignore) setError(loadError.message)
      })

    return () => {
      ignore = true
    }
  }, [id])

  const backLink = (
    <Link to="/admin" className="text-sm font-medium text-emerald-600 hover:underline">
      ← Back to all deals (admin)
    </Link>
  )

  if (error) {
    return (
      <>
        {backLink}
        <p className="mt-10 text-center font-semibold text-red-600">{error}</p>
      </>
    )
  }

  if (data === null) {
    return <p className="mt-10 text-center text-gray-500">Loading…</p>
  }

  const { deal, orders } = data

  function handleOrderChanged(changed) {
    setData({
      deal,
      orders: orders.map((order) => (order.id === changed.id ? changed : order)),
    })
  }

  return (
    <>
      {backLink}
      <h2 className="mt-4 text-2xl font-semibold text-gray-900">
        {deal.name} <span className="font-normal text-gray-500">#{deal.id}</span>
      </h2>

      <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 md:items-start">
        {isEditing ? (
          <DealForm
            deal={deal}
            onCancel={() => setIsEditing(false)}
            onSaved={(saved) => {
              setData({ deal: saved, orders })
              setIsEditing(false)
            }}
          />
        ) : (
          <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-700 sm:p-6">
            {deal.result && <DealResult deal={deal} />}
            <dl className="space-y-2">
              {[
                [deal.isOpen ? 'Ends' : 'Ended', formatDate(deal.endsAt)],
                ['Normal price', formatPrice(deal.normalPrice)],
                ['People joined', deal.peopleJoined],
                ['Paid orders', deal.paidOrders],
                ['Stock', `${deal.stock} (${deal.stockLeft} left)`],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt>{label}</dt>
                  <dd className="text-right font-semibold text-gray-900">{value}</dd>
                </div>
              ))}
            </dl>
            <PriceLevels
              priceLevels={deal.priceLevels}
              currentPrice={deal.finalPrice}
              activeLabel="final"
            />
            {deal.canEdit ? (
              <button type="button" onClick={() => setIsEditing(true)} className={plainButton}>
                Edit deal
              </button>
            ) : (
              <p className="text-gray-500">{readOnlyReason(deal)}</p>
            )}
          </section>
        )}

        <section>
          <h3 className="font-semibold text-gray-900">Orders ({orders.length})</h3>
          {deal.isOpen && orders.length > 0 && (
            <p className="mt-1 text-sm text-gray-500">
              Orders can be packed after the deal closes successfully.
            </p>
          )}
          {orders.length === 0 && <p className="mt-2 text-sm text-gray-500">No orders yet.</p>}
          <ul className="mt-3 space-y-3">
            {orders.map((order) => (
              <AdminOrder key={order.id} order={order} onChanged={handleOrderChanged} />
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}

export default AdminDealPage
