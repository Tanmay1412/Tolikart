import { useEffect, useState } from 'react'
import { getDeals } from '../api/deals.js'

// The last answer, kept while the site is open. Moving between pages shows it
// straight away, and a fresh copy replaces it a moment later.
let lastDeals = null

// Loads every open deal. Returns { deals, error, tryAgain }.
// deals is null while the very first answer is on its way.
export function useDeals() {
  const [deals, setDeals] = useState(lastDeals)
  const [error, setError] = useState(null)
  // Pressing "Try again" adds 1, which makes the effect below run again.
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // Ignore an answer that arrives after the page has closed.
    let ignore = false

    getDeals()
      .then((loadedDeals) => {
        lastDeals = loadedDeals
        if (!ignore) setDeals(loadedDeals)
      })
      .catch((loadError) => {
        if (!ignore) setError(loadError.message)
      })

    return () => {
      ignore = true
    }
  }, [attempt])

  function tryAgain() {
    setError(null)
    setAttempt(attempt + 1)
  }

  // Older deals are better than an error message, so only show the error without them.
  return { deals, error: deals === null ? error : null, tryAgain }
}
