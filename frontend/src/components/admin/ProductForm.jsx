import { useState } from 'react'
import { saveProduct } from '../../api/admin.js'
import { paiseToRupees, rupeesToPaise } from '../../utils/adminForms.js'
import { inputClass } from '../../utils/inputClass.js'
import { mainButton, plainButton } from './buttons.js'

// Adds a product, or edits the one it's given.
function ProductForm({ product, onSaved, onCancel }) {
  const [error, setError] = useState(null)
  const [isSending, setIsSending] = useState(false)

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
      className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 sm:p-6"
    >
      <h3 className="font-semibold text-gray-900">
        {product ? `Edit ${product.name}` : 'Add a product'}
      </h3>
      {product && (
        <p className="text-sm text-gray-500">
          Changes show from the product's next deal. Its open and closed deals stay as they are.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-gray-700">
          Name
          <input
            name="name"
            required
            maxLength={100}
            defaultValue={product?.name}
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Category
          <input
            name="category"
            required
            maxLength={50}
            defaultValue={product?.category}
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Normal price (₹)
          <input
            name="price"
            required
            inputMode="decimal"
            defaultValue={product && paiseToRupees(product.normalPrice)}
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Image (/images/lamp.svg or an https:// link)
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
