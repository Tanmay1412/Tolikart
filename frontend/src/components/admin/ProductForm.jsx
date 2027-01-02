import { useState } from 'react'
import { saveProduct } from '../../api/admin.js'
import { paiseToRupees, rupeesToPaise } from '../../utils/adminForms.js'
import { CATEGORIES } from '../../utils/categories.js'
import { inputClass } from '../../utils/inputClass.js'
import { mainButton, plainButton } from '../../utils/buttons.js'

// Adds a product, or edits the one it's given.
function ProductForm({ product, onSaved, onCancel }) {
  const [error, setError] = useState(null)
  const [isSending, setIsSending] = useState(false)

  // An older product can have a category that isn't in the list. Keep it as a choice.
  const categories = [
    ...new Set([...CATEGORIES.map((category) => category.name), product?.category]),
  ].filter(Boolean)

  async function handleSubmit(event) {
    // Stop the browser from reloading the page.
    event.preventDefault()
    const { name, category, image, price } = Object.fromEntries(new FormData(event.currentTarget))

    const normalPrice = rupeesToPaise(price)
    if (normalPrice === null) {
      setError('Enter the price like 799 or 799.50')
      return
    }

    setError(null)
    setIsSending(true)
    try {
      onSaved(await saveProduct(product?.id, { name, category, image, normalPrice }))
    } catch (saveError) {
      setError(saveError.message)
      setIsSending(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-line bg-white p-4 sm:p-6"
    >
      <h2 className="font-semibold text-ink">
        {product ? `Edit ${product.name}` : 'Add a product'}
      </h2>
      {product && (
        <p className="text-sm text-ink-soft">
          Changes show from the product's next deal. Its open and closed deals stay as they are.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-ink">
          Name
          <input
            name="name"
            required
            maxLength={100}
            defaultValue={product?.name}
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-medium text-ink">
          Category
          <select
            name="category"
            required
            defaultValue={product?.category ?? ''}
            className={inputClass}
          >
            <option value="" disabled>
              Choose a category
            </option>
            {categories.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-ink">
          Normal price (₹)
          <input
            name="price"
            required
            inputMode="decimal"
            defaultValue={product && paiseToRupees(product.normalPrice)}
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-medium text-ink">
          Image (/images/lamp.webp or an https:// link)
          <input
            name="image"
            required
            maxLength={500}
            pattern="(/images/|https://)\S+"
            title="Starts with /images/ or https://"
            defaultValue={product?.image}
            className={inputClass}
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="text-sm font-semibold text-red-600">
          {error}
        </p>
      )}

      <div className="flex gap-3">
        <button type="submit" disabled={isSending} className={mainButton}>
          {isSending ? 'Saving…' : 'Save product'}
        </button>
        <button type="button" onClick={onCancel} className={plainButton}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export default ProductForm
