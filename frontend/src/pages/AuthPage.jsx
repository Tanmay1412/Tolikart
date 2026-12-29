import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { logIn, signUp } from '../api/auth.js'

const inputClass =
  'mt-1 w-full rounded-lg border border-gray-300 bg-white px-4 py-2 focus:border-emerald-600 focus:outline-none'

// The login page, or the sign up page when isSignUp is true.
function AuthPage({ isSignUp = false, user, onLogin }) {
  const [error, setError] = useState(null)
  const [isSending, setIsSending] = useState(false)

  // Already logged in, or just finished logging in: go to the deals.
  if (user) {
    return <Navigate to="/" replace />
  }

  const title = isSignUp ? 'Sign up' : 'Log in'

  async function handleSubmit(event) {
    // Stop the browser from reloading the page.
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget))

    setError(null)
    setIsSending(true)
    try {
      onLogin(await (isSignUp ? signUp(form) : logIn(form)))
    } catch (sendError) {
      setError(sendError.message)
      setIsSending(false)
    }
  }

  return (
    <div className="mx-auto mt-6 max-w-md rounded-xl border border-gray-200 bg-white p-6">
      <h2 className="text-2xl font-semibold text-gray-900">{title}</h2>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {isSignUp && (
          <label className="block text-sm font-medium text-gray-700">
            Name
            <input name="name" required maxLength={100} autoComplete="name" className={inputClass} />
          </label>
        )}

        <label className="block text-sm font-medium text-gray-700">
          Email
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            className={inputClass}
          />
        </label>

        <label className="block text-sm font-medium text-gray-700">
          Password{isSignUp && ' (at least 8 characters)'}
          <input
            name="password"
            type="password"
            required
            minLength={isSignUp ? 8 : undefined}
            maxLength={128}
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            className={inputClass}
          />
        </label>

        {error && (
          <p role="alert" className="text-sm font-semibold text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSending}
          className="w-full rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700 disabled:bg-gray-300"
        >
          {isSending ? 'Please wait…' : title}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-gray-600">
        {isSignUp ? 'Already have an account? ' : 'New to Tolikart? '}
        <Link
          to={isSignUp ? '/login' : '/signup'}
          className="font-medium text-emerald-600 hover:underline"
        >
          {isSignUp ? 'Log in' : 'Sign up'}
        </Link>
      </p>
    </div>
  )
}

export default AuthPage
