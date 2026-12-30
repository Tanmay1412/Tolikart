import { sendForm } from './sendForm.js'

// Functions that talk to the backend's login API.
// The login itself lives in a cookie that JavaScript can't read. The browser
// stores it and sends it with every /api/... request on its own.

// Both return the logged-in user, or throw an Error with a message to show.
export function signUp({ name, email, password }) {
  return sendForm('/api/auth/signup', { name, email, password })
}

export function logIn({ email, password }) {
  return sendForm('/api/auth/login', { email, password })
}

export async function logOut() {
  const response = await fetch('/api/auth/logout', { method: 'POST' })

  if (!response.ok) {
    throw new Error(`Could not log out (status ${response.status})`)
  }
}

// Returns the logged-in user, or null if nobody is logged in.
export async function getMe() {
  const response = await fetch('/api/auth/me')

  if (response.status === 401) {
    return null
  }

  if (!response.ok) {
    throw new Error(`Could not check login (status ${response.status})`)
  }

  return response.json()
}
