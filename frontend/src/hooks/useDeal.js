import { useEffect, useState } from 'react'
import { getDeal } from '../api/deals.js'

// Loads one deal for a page. Returns { isLoading, deal, error }.
// deal is null when it doesn't exist.
export function useDeal(id) {
  // Deal ids are whole numbers. For /deals/abc the backend answers 422, not
  // 404, so catch that here and treat it as "no such deal" without asking it.
  const isValidId = /^\d+$/.test(id)

  // The answer from the backend, saved with the id it belongs to.
  const [result, setResult] = useState(null)

  // Load the deal when the page opens, and again if the id in the URL changes.
  useEffect(() => {
    if (!isValidId) return

    // Ignore an answer that arrives after the user has moved to another deal.
    let ignore = false

    getDeal(id)
      .then((deal) => {
        if (!ignore) setResult({ id, deal, error: null })
      })
      .catch((loadError) => {
        if (!ignore) setResult({ id, deal: null, error: loadError.message })
      })

    return () => {
      ignore = true
    }
  }, [id, isValidId])

  if (!isValidId) return { isLoading: false, deal: null, error: null }

  // Still loading if we have no answer yet, or only an answer for a different id.
  if (result === null || result.id !== id) return { isLoading: true, deal: null, error: null }

  return { isLoading: false, deal: result.deal, error: result.error }
}
