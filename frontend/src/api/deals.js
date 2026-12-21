// Functions that talk to the backend's deals API.
// The Vite proxy (vite.config.js) sends /api/... to FastAPI during development.

// The backend sends endsAt as UTC text, e.g. "2026-12-21T10:00:00Z".
// getTimeLeft needs a number of milliseconds, so convert it here, once,
// and the rest of the app can treat endsAt exactly like before.
// Every other field already has the name and type the frontend uses.
function toDeal(json) {
  return { ...json, endsAt: Date.parse(json.endsAt) }
}

// Returns every deal (an array).
// Throws an Error if the request fails, so the page can show an error message.
export async function getDeals() {
  // If the backend can't be reached at all, fetch throws on its own.
  const response = await fetch('/api/deals')

  // fetch does NOT throw for 404 or 500. It only tells us through response.ok.
  if (!response.ok) {
    throw new Error(`Could not load deals (status ${response.status})`)
  }

  const deals = await response.json()
  return deals.map(toDeal)
}

// Returns one deal, or null if the backend says it doesn't exist (404).
// Throws an Error for any other failed request.
//
// id - the deal's id, e.g. "3" (from the URL)
export async function getDeal(id) {
  // TODO (you): write this function.
  //  1. Request /api/deals/<id> from the backend.
  //  2. If the status is 404, return null.
  //  3. If the request failed in any other way, throw an Error (see getDeals).
  //  4. Otherwise read the JSON and return it converted with toDeal.
  throw new Error('Not implemented yet')
}
