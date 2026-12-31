import { useState } from 'react'
import { Link } from 'react-router'
import { formatPrice } from '../../utils/formatPrice.js'
import ProductForm from './ProductForm.jsx'
import { mainButton, plainButton } from './buttons.js'

function ProductsSection({ products, onChanged }) {
  // The id of the product being edited, 'new' while adding one, or null.
  const [editing, setEditing] = useState(null)

  const closeForm = () => setEditing(null)
  function handleSaved() {
    closeForm()
    onChanged()
  }

  return (
    <div className="space-y-4">
      {editing === 'new' ? (
        <ProductForm onSaved={handleSaved} onCancel={closeForm} />
      ) : (
        <button type="button" onClick={() => setEditing('new')} className={mainButton}>
          Add product
        </button>
      )}

      <ul className="space-y-3">
        {products.map((product) =>
          editing === product.id ? (
            <li key={product.id}>
              <ProductForm product={product} onSaved={handleSaved} onCancel={closeForm} />
            </li>
          ) : (
            <li
              key={product.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-gray-200 bg-white p-4"
            >
              <img
                src={product.image}
                alt=""
                className="size-12 rounded-lg border border-gray-200 object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="font-semibold wrap-anywhere text-gray-900">{product.name}</p>
                <p className="text-sm text-gray-500">
                  {product.category} · {formatPrice(product.normalPrice)}
                </p>
                {product.openDealId === null ? (
                  <p className="text-sm text-gray-500">No open deal</p>
                ) : (
                  <Link
                    to={`/admin/deals/${product.openDealId}`}
                    className="text-sm font-medium text-emerald-600 hover:underline"
                  >
                    Open deal #{product.openDealId}
                  </Link>
                )}
              </div>
              <button
                type="button"
                onClick={() => setEditing(product.id)}
                aria-label={`Edit ${product.name}`}
                className={plainButton}
              >
                Edit
              </button>
            </li>
          ),
        )}
      </ul>
    </div>
  )
}

export default ProductsSection
