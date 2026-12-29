import { afterEach, describe, expect, it, vi } from 'vitest'
import { getMe, logIn, logOut, signUp } from './auth.js'

const user = { id: 1, name: 'Asha', email: 'asha@example.com', isAdmin: false }

function mockFetch(status, body) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('signUp and logIn', () => {
  it('sends the sign up form and returns the user', async () => {
    const fetchMock = mockFetch(201, user)
    const form = { name: 'Asha', email: 'asha@example.com', password: 'correct horse' }

    expect(await signUp(form)).toEqual(user)
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/auth/signup')
    expect(JSON.parse(options.body)).toEqual(form)
  })

  it("shows the backend's own message", async () => {
    mockFetch(401, { detail: 'Wrong email or password' })

    await expect(logIn({})).rejects.toThrow('Wrong email or password')
  })

  it('shows a readable message for invalid fields', async () => {
    mockFetch(422, { detail: [{ msg: 'too short' }] })

    await expect(signUp({})).rejects.toThrow('Please check the details you entered')
  })
})

describe('getMe', () => {
  it('returns the logged-in user', async () => {
    mockFetch(200, user)
    expect(await getMe()).toEqual(user)
  })

  it('returns null when nobody is logged in', async () => {
    mockFetch(401, { detail: 'Please log in' })
    expect(await getMe()).toBeNull()
  })
})

describe('logOut', () => {
  it('throws if it fails', async () => {
    mockFetch(500, {})
    await expect(logOut()).rejects.toThrow('Could not log out (status 500)')
  })
})
