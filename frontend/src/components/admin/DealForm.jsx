import { useState } from 'react'
import { createDeal, editDeal } from '../../api/admin.js'
import { paiseToRupees, rupeesToPaise, toDateTimeField } from '../../utils/adminForms.js'
import { formatPrice } from '../../utils/formatPrice.js'
import { inputClass } from '../../utils/inputClass.js'
import { mainButton, plainButton, textLink } from '../../utils/buttons.js'

const MOST_LEVELS = 10

// Creates a deal for one of the products, or edits the deal it's given.
// The backend checks all the rules. This form only passes on its answer.
function DealForm({ deal, products, onSaved, onCancel }) {
  const [productId, setProductId] = useState(deal?.productId ?? products[0].id)
  // The price levels as text, smallest group first. The key tells React which row is which.
  const [levels, setLevels] = useState(() =>
    deal
      ? deal.priceLevels.toReversed().map(({ people, price }) => ({
          key: people,
          people: String(people),
          price: paiseToRupees(price),
        }))
      : [
          { key: 1, people: '10', price: '' },
          { key: 2, people: '50', price: '' },
        ],
  )
  const [error, setError] = useState(null)
  const [isSending, setIsSending] = useState(false)

  const normalPrice = deal
    ? deal.normalPrice
    : products.find((product) => product.id === productId).normalPrice

  function changeLevel(key, change) {
    setLevels(levels.map((level) => (level.key === key ? { ...level, ...change } : level)))
  }

  function addLevel() {
    const key = Math.max(...levels.map((level) => level.key)) + 1
    setLevels([...levels, { key, people: '', price: '' }])
  }

  async function handleSubmit(event) {
    // Stop the browser from reloading the page.
    event.preventDefault()
    const { stock, endsAt } = Object.fromEntries(new FormData(event.currentTarget))

    const priceLevels = levels.map((level) => ({
      people: Number(level.people),
      price: rupeesToPaise(level.price),
    }))
    if (priceLevels.some((level) => level.price === null)) {
      setError('Enter prices like 799 or 799.50')
      return
    }

    // The field has the admin's local time. The backend gets the same moment in UTC.
    const terms = { stock: Number(stock), endsAt: new Date(endsAt).toISOString(), priceLevels }

    setError(null)
    setIsSending(true)
    try {
      onSaved(await (deal ? editDeal(deal.id, terms) : createDeal({ productId, ...terms })))
    } catch (saveError) {
      setError(saveError.message)
    }
    setIsSending(false)
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-line bg-white p-4 sm:p-6"
    >
      <h2 className="font-semibold text-ink">{deal ? 'Edit this deal' : 'New deal'}</h2>

      {!deal && (
        <label className="block text-sm font-medium text-ink">
          Product
          <select
            name="product"
            value={productId}
            onChange={(event) => setProductId(Number(event.target.value))}
            className={inputClass}
          >
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-ink">
          Stock (items in total)
          <input
            name="stock"
            type="number"
            required
            min={1}
            max={100000}
            defaultValue={deal?.stock ?? 100}
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-medium text-ink">
          Ends at (your local time)
          <input
            name="endsAt"
            type="datetime-local"
            required
            defaultValue={deal && toDateTimeField(new Date(deal.endsAt))}
            className={inputClass}
          />
        </label>
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-ink">
          Price levels. A larger group must pay less, and every price must be below the normal price
          of {formatPrice(normalPrice)}.
        </legend>

        <div className="mt-2 space-y-3">
          {levels.map((level) => (
            <div key={level.key} className="flex items-end gap-2 sm:gap-3">
              <label className="min-w-0 flex-1 text-sm text-ink-soft">
                People
                <input
                  name="levelPeople"
                  type="number"
                  required
                  min={1}
                  max={100000}
                  value={level.people}
                  onChange={(event) => changeLevel(level.key, { people: event.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="min-w-0 flex-1 text-sm text-ink-soft">
                Price (₹)
                <input
                  name="levelPrice"
                  required
                  inputMode="decimal"
                  value={level.price}
                  onChange={(event) => changeLevel(level.key, { price: event.target.value })}
                  className={inputClass}
                />
              </label>
              <button
                type="button"
                disabled={levels.length === 1}
                onClick={() => setLevels(levels.filter((other) => other.key !== level.key))}
                aria-label={`Remove the level for ${level.people || 'no'} people`}
                className={plainButton}
              >
                ✕
              </button>
            </div>
          ))}
        </div>

        {levels.length < MOST_LEVELS && (
          <button
            type="button"
            onClick={addLevel}
            className={`mt-3 cursor-pointer text-sm ${textLink}`}
          >
            + Add a level
          </button>
        )}
      </fieldset>

      {error && (
        <p role="alert" className="text-sm font-semibold text-red-600">
          {error}
        </p>
      )}

      <div className="flex gap-3">
        <button type="submit" disabled={isSending} className={mainButton}>
          {isSending ? 'Saving…' : deal ? 'Save changes' : 'Create deal'}
        </button>
        <button type="button" onClick={onCancel} className={plainButton}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export default DealForm
