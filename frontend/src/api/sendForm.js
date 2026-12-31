// Sends a form to the backend as JSON and returns the answer. Use PUT to change something.
// Throws an Error with a message that can be shown to the user.
export async function sendForm(url, form, method = 'POST') {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(form),
  })
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    // Our own errors have a text detail. For invalid fields it's a list instead.
    if (typeof body?.detail === 'string') throw new Error(body.detail)
    if (response.status === 422) throw new Error('Please check the details you entered')
    throw new Error(`Something went wrong (status ${response.status})`)
  }

  return body
}
