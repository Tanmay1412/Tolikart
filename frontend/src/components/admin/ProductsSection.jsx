import { useState } from 'react'
import { Link } from 'react-router'
import { formatPrice } from '../../utils/formatPrice.js'
import ProductForm from './ProductForm.jsx'
import { mainButton, plainButton, textLink } from '../../utils/buttons.js'
import { productImage } from '../../utils/productImage.js'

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
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-white p-4"
            >
              <img
                src={productImage(product.image)}
                alt=""
                className="size-12 rounded-lg bg-mist object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="font-semibold wrap-anywhere text-ink">{product.name}</p>
                <p className="text-sm text-ink-soft">
                  {product.category} · {formatPrice(product.normalPrice)}
                </p>
                {product.openDealId === null ? (
                  <p className="text-sm text-ink-soft">No open deal</p>
                ) : (
                  <Link
                    to={`/admin/deals/${product.openDealId}`}
                    className={`text-sm ${textLink}`}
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
